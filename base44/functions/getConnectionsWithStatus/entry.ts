import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 1. Get Outgoing Connections (People I am sharing with)
        const outgoing = await base44.entities.Connection.filter({ user_id: user.id });

        // 2. Get Incoming Connections (People sharing with me)
        const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id });

        // 3. Identify all User IDs to fetch for fresh profile data
        const outgoingUserIds = outgoing
            .map(c => c.connected_user_id)
            .filter(id => id); // Filter out nulls (invited but not signed up/linked yet)

        const incomingUserIds = incoming
            .map(c => c.user_id)
            .filter(id => id);

        const allUserIds = [...new Set([...outgoingUserIds, ...incomingUserIds])];

        // 4. Fetch User Details
        let usersById = new Map();
        if (allUserIds.length > 0) {
            // Fetch users in parallel
            // Note: Ideally we'd use an $in query if available, but mapping parallel filters works reliably for reasonable sets
            const userPromises = allUserIds.map(id => base44.asServiceRole.entities.User.filter({ id }));
            const usersResults = await Promise.all(userPromises);
            const flatUsers = usersResults.flat();
            usersById = new Map(flatUsers.map(u => [u.id, u]));
        }

        // 5. Combine and Annotate
        const combinedMap = new Map();

        // Process Outgoing
        outgoing.forEach(conn => {
            if (conn.invited) {
                const email = conn.connected_user_email;
                // Try to get fresh user data if available
                const freshUser = conn.connected_user_id ? usersById.get(conn.connected_user_id) : null;
                
                // Determine name and avatar with fallback logic
                const localName = `${conn.first_name || ''} ${conn.last_name || ''}`.trim();

                // Priority: Local Edit (First/Last) -> Fresh User Data -> Connection Snapshot Name -> Email/Unknown
                const name = localName || 
                             freshUser?.full_name || 
                             conn.connected_user_name || 
                             email;

                const avatar = freshUser?.avatar || freshUser?.image || conn.connected_user_avatar;

                if (!combinedMap.has(email)) {
                    combinedMap.set(email, {
                        id: conn.id, // Prefer my connection ID for editing/deleting my outgoing share
                        user_id: conn.connected_user_id,
                        email: email,
                        name: name,
                        avatar: avatar,
                        phone: conn.mobile_phone,
                        connection_obj: conn,
                        sharing_with_them: true,
                        sharing_with_me: false
                    });
                } else {
                    const entry = combinedMap.get(email);
                    entry.sharing_with_them = true;
                    entry.connection_obj = conn;
                    // Update with fresher data if we found it now but maybe didn't before (unlikely order but safe)
                    if (freshUser) {
                        entry.name = name;
                        entry.avatar = avatar;
                    }
                }
            }
        });

        // Process Incoming
        incoming.forEach(conn => {
            const sharer = usersById.get(conn.user_id);
            if (sharer) {
                const email = sharer.email;
                
                if (!combinedMap.has(email)) {
                     combinedMap.set(email, {
                        id: `incoming_${conn.id}`, // specific ID, though deleting this usually requires unsubscribing
                        user_id: sharer.id,
                        email: email,
                        name: sharer.full_name || sharer.email,
                        avatar: sharer.avatar || sharer.image, 
                        phone: null, 
                        sharing_with_them: false,
                        sharing_with_me: true
                    });
                } else {
                    const entry = combinedMap.get(email);
                    entry.sharing_with_me = true;
                }
            }
        });

        return Response.json({
            connections: Array.from(combinedMap.values())
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});