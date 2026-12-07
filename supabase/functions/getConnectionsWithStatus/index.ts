import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { connectionPlace } from '../_shared/whereAreYou.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        // One database call (waldo_connections_with_status): the signed-in
        // user's connections, who added them, those users and their current
        // trips. Null or a permission error means not signed in.
        const { data, error } = await base44.rpc('waldo_connections_with_status');
        if (error) {
            if (error.code === '42501' || error.code === 'PGRST301' || error.code === 'PGRST302') {
                return Response.json({ error: 'Unauthorized' }, { status: 401 });
            }
            throw new Error(error.message);
        }
        if (!data) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const outgoing = data.outgoing;
        const incoming = data.incoming;
        const usersById = new Map(data.users.map(u => [u.id, u]));
        const locationsByUserId = new Map(data.events.map(ev => [ev.created_by_id, ev]));
        const sharersWithMe = new Set(incoming.map(ic => ic.user_id));

        // Combine and annotate
        const combinedMap = new Map();

        // Process Outgoing
        outgoing.forEach(conn => {
            if (conn.invited) {
                const email = conn.connected_user_email;
                const freshUser = conn.connected_user_id ? usersById.get(conn.connected_user_id) : null;
                const localName = `${conn.first_name || ''} ${conn.last_name || ''}`.trim();
                const name = localName || freshUser?.full_name || conn.connected_user_name || email;
                const avatar = freshUser?.avatar || freshUser?.image || conn.connected_user_avatar;

                // What they told you ("Where are you?" answer while it lasts,
                // else where they live, or a home base you set yourself).
                const told = connectionPlace(conn);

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

                // A fresh answer wins, then a trip they're sharing, then where they live.
                const currentLocation = (told && !told.is_home_base ? told : null) || eventLocation || told;
                const sharingWithMe = conn.connected_user_id ? sharersWithMe.has(conn.connected_user_id) : false;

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
