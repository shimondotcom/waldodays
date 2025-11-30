import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 1. Get Outgoing Connections (People I am sharing with)
        // We use standard user scope for this as it's the user's own data
        const outgoing = await base44.entities.Connection.filter({ user_id: user.id });

        // 2. Get Incoming Connections (People sharing with me)
        // We use service role because we are querying other users' connection records
        const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id });

        // 3. Combine and Annotate
        const combinedMap = new Map();

        // Process Outgoing
        outgoing.forEach(conn => {
            if (conn.invited) { // Only consider invited connections as "Active" for the main list logic if desired, but here we get raw state
                const email = conn.connected_user_email;
                if (!combinedMap.has(email)) {
                    combinedMap.set(email, {
                        id: conn.id, // Prefer my connection ID for editing
                        user_id: conn.connected_user_id,
                        email: email,
                        name: conn.connected_user_name || `${conn.first_name || ''} ${conn.last_name || ''}`.trim(),
                        avatar: conn.connected_user_avatar,
                        phone: conn.mobile_phone,
                        connection_obj: conn,
                        sharing_with_them: true,
                        sharing_with_me: false
                    });
                } else {
                    const entry = combinedMap.get(email);
                    entry.sharing_with_them = true;
                    entry.connection_obj = conn; // Update to my connection object for editing
                }
            }
        });

        // Process Incoming
        incoming.forEach(conn => {
            // For incoming, the 'user' is the one sharing with me.
            // I am the 'connected_user'.
            // We need to find who THEY are.
            // We might need to fetch their user details if not fully populated in the connection record, 
            // but Connection entity stores connected_user details, not owner details usually.
            // Wait, the Connection entity has 'user_id' (owner). It doesn't store owner's name/email/avatar on the record itself usually.
            // We need to fetch the owner's user record to know who is sharing with me.
            
            const sharerId = conn.user_id;
            // We'll fetch users in bulk later or just rely on what we have if possible.
            // Actually, we need their email to match.
            // Since we don't have the owner's email on the Connection record, we have to fetch the User entity.
        });

        // Optimization: Get all user IDs from incoming connections to fetch details
        const incomingUserIds = [...new Set(incoming.map(c => c.user_id))];
        
        let incomingUsers = [];
        if (incomingUserIds.length > 0) {
            // Use service role to fetch user details (limitations on listing users might apply otherwise)
            // We can't filter by array of IDs easily in one go with simple filter usually unless supported.
            // Assuming basic filter doesn't support $in, we might do parallel fetches or filter all users (bad).
            // Better: iterate and fetch or assume small number.
            // Let's try to fetch all users and filter in memory if list is small, or fetch individually.
            // For scalability, fetch individually is safer if no $in support.
            // Base44 `filter` supports simple queries.
            // Let's just fetch all users for now if we can't do $in.
            // Actually, let's try to just use `base44.asServiceRole.entities.User.list()` and match.
            
             // NOTE: Use Promise.all for parallel fetching if needed, but list() is better if we can filter.
             // Let's assume we can't easily get user details without querying User entity.
             // Let's fetch all users (might be heavy) or just loop.
             // We'll loop for now as it's safer implementation-wise.
             
             const userPromises = incomingUserIds.map(id => base44.asServiceRole.entities.User.filter({ id }));
             const usersResults = await Promise.all(userPromises);
             incomingUsers = usersResults.flat();
        }
        
        const usersById = new Map(incomingUsers.map(u => [u.id, u]));

        incoming.forEach(conn => {
            const sharer = usersById.get(conn.user_id);
            if (sharer) {
                const email = sharer.email;
                if (!combinedMap.has(email)) {
                     combinedMap.set(email, {
                        id: `incoming_${conn.id}`, // specific ID for incoming-only
                        user_id: sharer.id,
                        email: email,
                        name: sharer.full_name || sharer.email,
                        avatar: sharer.avatar || sharer.image, // handle potential field names
                        phone: null, // We might not know their phone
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