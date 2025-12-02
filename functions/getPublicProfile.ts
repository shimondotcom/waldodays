import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const currentUser = await base44.auth.me();
        
        if (!currentUser) return Response.json({ error: 'Unauthorized' }, { status: 401 });

        const { email } = await req.json();

        if (!email) return Response.json({ error: 'Email required' }, { status: 400 });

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
        
        let stats = { places: 0, countries: 0, connections: 0 };
        let publicPlaces = [];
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

            // Places
            // If connected: show 'connections' and 'public' places
            // If not: show 'public' only
            const visibilityFilter = isConnected ? ['public', 'connections'] : ['public'];
            
            // Fetch places
            const allPlaces = await base44.asServiceRole.entities.Place.filter({ created_by: email });
            
            // Filter by visibility
            const visiblePlaces = allPlaces.filter(p => visibilityFilter.includes(p.visibility || 'connections'));
            
            publicPlaces = visiblePlaces;
            stats.places = allPlaces.length; // Total count might be private, but let's show total or visible? Visible is safer.
            stats.places = visiblePlaces.length; 

            const countries = new Set(visiblePlaces.map(p => p.country).filter(Boolean));
            stats.countries = countries.size;
        }

        return Response.json({
            data: {
                user: targetUserData,
                isConnected,
                mutualConnections,
                publicPlaces,
                stats
            }
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});