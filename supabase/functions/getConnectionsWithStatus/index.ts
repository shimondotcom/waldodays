import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // 1. Outgoing Connections (people I added) + Incoming Connections (Waldo users who added me)
        const [outgoing, incoming] = await Promise.all([
            base44.entities.Connection.filter({ user_id: user.id }),
            base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id }),
        ]);

        // 2. Bulk-load linked Waldo users and their active location events in two queries
        const allUserIds = [...new Set([
            ...outgoing.map(c => c.connected_user_id),
            ...incoming.map(c => c.user_id),
        ].filter(Boolean))];

        let usersById = new Map();
        const locationsByUserId = new Map();

        if (allUserIds.length > 0) {
            const [users, activeEvents] = await Promise.all([
                base44.asServiceRole.entities.User.filter({ id: { $in: allUserIds } }),
                base44.asServiceRole.entities.LocationEvent.filter({
                    created_by_id: { $in: allUserIds },
                    end_date: { $gte: today },
                    visibility: { $ne: 'private' },
                }),
            ]);

            usersById = new Map(users.map(u => [u.id, u]));

            // Keep the most recently started event per user
            for (const ev of activeEvents) {
                const latest = locationsByUserId.get(ev.created_by_id);
                if (!latest || (ev.start_date || '') > (latest.start_date || '')) {
                    locationsByUserId.set(ev.created_by_id, ev);
                }
            }
        }

        // 3. Combine and Annotate
        const combinedMap = new Map();

        // Process Outgoing
        outgoing.forEach(conn => {
            if (conn.invited) {
                const email = conn.connected_user_email;
                const freshUser = conn.connected_user_id ? usersById.get(conn.connected_user_id) : null;
                const localName = `${conn.first_name || ''} ${conn.last_name || ''}`.trim();
                const name = localName || freshUser?.full_name || conn.connected_user_name || email;
                const avatar = freshUser?.avatar || freshUser?.image || conn.connected_user_avatar;

                // Home base location from Connection
                const homeBaseLocation = (conn.home_base_status === 'provided' && conn.home_city)
                    ? { city: conn.home_city, state: conn.home_state, country: conn.home_country, lat: conn.home_lat, lng: conn.home_lng, is_home_base: true }
                    : null;

                // Active LocationEvent for Waldo users, fallback to home base from User record
                const eventLocation = conn.connected_user_id
                    ? (() => {
                        const ev = locationsByUserId.get(conn.connected_user_id);
                        if (ev) return { city: ev.city, state: ev.state, country: ev.country, lat: ev.coordinates?.lat, lng: ev.coordinates?.lng };
                        const wu = usersById.get(conn.connected_user_id);
                        if (wu?.home_city) return { city: wu.home_city, state: wu.home_state, country: wu.home_country, lat: wu.home_lat, lng: wu.home_lng, is_home_base: true };
                        return null;
                    })()
                    : null;

                const currentLocation = eventLocation || homeBaseLocation;
                const sharingWithMe = conn.connected_user_id ? incoming.some(ic => ic.user_id === conn.connected_user_id) : false;

                if (!combinedMap.has(email)) {
                    combinedMap.set(email, {
                        id: conn.id,
                        user_id: conn.connected_user_id,
                        email: email,
                        name: name,
                        avatar: avatar,
                        phone: conn.mobile_phone,
                        connection_obj: conn,
                        sharing_with_them: true,
                        sharing_with_me: sharingWithMe,
                        current_location: currentLocation,
                        home_base_status: conn.home_base_status || null
                    });
                } else {
                    const entry = combinedMap.get(email);
                    entry.sharing_with_them = true;
                    entry.connection_obj = conn;
                    if (!entry.current_location) entry.current_location = currentLocation;
                    if (sharingWithMe) entry.sharing_with_me = true;
                    if (freshUser) { entry.name = name; entry.avatar = avatar; }
                    if (!entry.home_base_status) entry.home_base_status = conn.home_base_status || null;
                }
            }
        });

        // Process Incoming
        incoming.forEach(conn => {
            const sharer = usersById.get(conn.user_id);
            if (sharer) {
                const email = sharer.email;
                const locationEvent = locationsByUserId.get(sharer.id);
                const currentLocation = locationEvent
                    ? { city: locationEvent.city, state: locationEvent.state, country: locationEvent.country, lat: locationEvent.coordinates?.lat, lng: locationEvent.coordinates?.lng }
                    : (sharer.home_city ? { city: sharer.home_city, state: sharer.home_state, country: sharer.home_country, lat: sharer.home_lat, lng: sharer.home_lng, is_home_base: true } : null);

                if (!combinedMap.has(email)) {
                    combinedMap.set(email, {
                        id: `incoming_${conn.id}`,
                        user_id: sharer.id,
                        email: email,
                        name: sharer.full_name || sharer.email,
                        avatar: sharer.avatar || sharer.image,
                        phone: null,
                        sharing_with_them: false,
                        sharing_with_me: true,
                        current_location: currentLocation,
                        home_base_status: null
                    });
                } else {
                    const entry = combinedMap.get(email);
                    entry.sharing_with_me = true;
                    if (!entry.current_location) entry.current_location = currentLocation;
                }
            }
        });

        return Response.json({
            connections: Array.from(combinedMap.values())
        });

    } catch (error) {
        console.error('getConnectionsWithStatus error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
