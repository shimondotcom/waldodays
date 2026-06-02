import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // 1. Get Outgoing Connections (People I am sharing with)
        const outgoing = await base44.entities.Connection.filter({ user_id: user.id });

        // 2. Get Incoming Connections (Waldo users sharing with me via Connection entity)
        const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id });

        // 3. Get FriendLocation records — non-Waldo contacts who responded to a location request
        const allFriendLocations = await base44.asServiceRole.entities.FriendLocation.filter({
            requester_id: user.id,
            status: 'shared'
        });
        // Mark expired ones and keep only active
        const activeFriendLocations = [];
        for (const fl of allFriendLocations) {
            if (fl.expires_at < today) {
                await base44.asServiceRole.entities.FriendLocation.update(fl.id, { status: 'expired' });
            } else {
                activeFriendLocations.push(fl);
            }
        }
        // Map by friend_email for quick lookup
        const friendLocationByEmail = new Map(activeFriendLocations.map(fl => [fl.friend_email, fl]));

        // 4. Identify all User IDs to fetch for fresh profile data
        const outgoingUserIds = outgoing.map(c => c.connected_user_id).filter(id => id);
        const incomingUserIds = incoming.map(c => c.user_id).filter(id => id);
        const allUserIds = [...new Set([...outgoingUserIds, ...incomingUserIds])];

        // 5. Fetch User Details
        let usersById = new Map();
        if (allUserIds.length > 0) {
            const userPromises = allUserIds.map(id => base44.asServiceRole.entities.User.filter({ id }));
            const usersResults = await Promise.all(userPromises);
            const flatUsers = usersResults.flat();
            usersById = new Map(flatUsers.map(u => [u.id, u]));
        }

        // 6. Fetch current LocationEvent for Waldo users (latest active one)
        const locationsByUserId = new Map();
        if (allUserIds.length > 0) {
            const locationPromises = allUserIds.map(id =>
                base44.asServiceRole.entities.LocationEvent.filter({ created_by_id: id })
            );
            const locationResults = await Promise.all(locationPromises);
            locationResults.forEach((events, idx) => {
                const userId = allUserIds[idx];
                // Find the most recent active event (end_date >= today)
                const active = events
                    .filter(e => e.end_date >= today && e.visibility !== 'private')
                    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
                if (active) locationsByUserId.set(userId, active);
            });
        }

        // 7. Combine and Annotate
        const combinedMap = new Map();

        // Process Outgoing
        outgoing.forEach(conn => {
            if (conn.invited) {
                const email = conn.connected_user_email;
                const freshUser = conn.connected_user_id ? usersById.get(conn.connected_user_id) : null;
                const localName = `${conn.first_name || ''} ${conn.last_name || ''}`.trim();
                const name = localName || freshUser?.full_name || conn.connected_user_name || email;
                const avatar = freshUser?.avatar || freshUser?.image || conn.connected_user_avatar;

                // Check if this connection has shared their location back via FriendLocation
                const friendLoc = friendLocationByEmail.get(email);
                const currentLocation = friendLoc
                    ? { city: friendLoc.city, state: friendLoc.state, country: friendLoc.country, lat: friendLoc.lat, lng: friendLoc.lng, expires_at: friendLoc.expires_at }
                    : (conn.connected_user_id ? (() => { const ev = locationsByUserId.get(conn.connected_user_id); return ev ? { city: ev.city, state: ev.state, country: ev.country, lat: ev.coordinates?.lat, lng: ev.coordinates?.lng } : null; })() : null);

                const sharingWithMe = !!friendLoc || (conn.connected_user_id ? incoming.some(ic => ic.user_id === conn.connected_user_id) : false);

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
                        current_location: currentLocation
                    });
                } else {
                    const entry = combinedMap.get(email);
                    entry.sharing_with_them = true;
                    entry.connection_obj = conn;
                    if (!entry.current_location) entry.current_location = currentLocation;
                    if (sharingWithMe) entry.sharing_with_me = true;
                    if (freshUser) { entry.name = name; entry.avatar = avatar; }
                }
            }
        });

        // Process Incoming (Waldo users sharing with me)
        incoming.forEach(conn => {
            const sharer = usersById.get(conn.user_id);
            if (sharer) {
                const email = sharer.email;
                const locationEvent = locationsByUserId.get(sharer.id);
                const currentLocation = locationEvent
                    ? { city: locationEvent.city, state: locationEvent.state, country: locationEvent.country, lat: locationEvent.coordinates?.lat, lng: locationEvent.coordinates?.lng }
                    : null;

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
                        current_location: currentLocation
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