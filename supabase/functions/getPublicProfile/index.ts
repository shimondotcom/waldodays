import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const currentUser = await base44.auth.me();
        
        if (!currentUser) return Response.json({ error: 'Unauthorized' }, { status: 401 });

        const { email } = await req.json();

        if (!email || typeof email !== 'string') return Response.json({ error: 'Email required' }, { status: 400 });

        // 1. Check if connected
        const connection = await base44.entities.Connection.filter({
            user_id: currentUser.id,
            connected_user_email: email,
            status: 'accepted'
        });
        
        const isConnected = connection.length > 0;

        // 2. Get target user info (limited)
        // Since we can't query Users table directly for others usually, we rely on:
        // - existing connection data if available
        // - or searching in connections where this user is present
        // For now, we'll simulate getting user basics. In a real app, we'd have a public_users view or similar.
        // Workaround: Look for a connection record WHERE user_id is the target.
        // But we don't know target's ID easily if we aren't connected.
        // We can look for ANY connection where connected_user_email == email.
        const anyConnection = await base44.asServiceRole.entities.Connection.filter({
            connected_user_email: email
        }, 'created_date', 1);
        
        if (anyConnection.length === 0) {
             return Response.json({ error: 'User not found' }, { status: 404 });
        }

        const targetUserData = {
            name: anyConnection[0].connected_user_name,
            avatar: anyConnection[0].connected_user_avatar,
            email: email
        };

        // 3. Get Stats (Connections count)
        // Count how many connections this email has (as user_id) -> hard without ID.
        // Use connected_user_id from the record found above if available.
        const targetUserId = anyConnection[0].connected_user_id;
        
        let stats = { connections: 0 };
        let mutualConnections = 0;

        if (targetUserId) {
            // Connection Count (approximate from how many people connected to them? No, that's inbound. Outbound needs their ID)
            // We can count outbound using service role if we have their ID.
            const connectionsList = await base44.asServiceRole.entities.Connection.filter({ user_id: targetUserId });
            stats.connections = connectionsList.length;

            // Mutuals
            if (!isConnected) {
                const myConnections = await base44.entities.Connection.filter({ user_id: currentUser.id });
                const myEmails = new Set(myConnections.map(c => c.connected_user_email));
                const theirEmails = new Set(connectionsList.map(c => c.connected_user_email));
                // Intersection
                mutualConnections = [...myEmails].filter(x => theirEmails.has(x)).length;
            }

            // Places logic removed
        }

        return Response.json({
            data: {
                user: targetUserData,
                isConnected,
                mutualConnections,
                stats
            }
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
