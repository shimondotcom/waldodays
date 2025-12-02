import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 1. Get my connections
        const myConnections = await base44.entities.Connection.filter({ user_id: user.id });
        const myConnectionEmails = new Set(myConnections.map(c => c.connected_user_email));
        myConnectionEmails.add(user.email); // Exclude self

        // 2. Find potential suggestions
        // We look for connections OF my connections that are visible
        // Limit to scanning a subset of friends to keep performance okay
        const friendsToScan = myConnections.slice(0, 10);
        
        const suggestionsMap = new Map();

        for (const friend of friendsToScan) {
            // Get friend's connections that are NOT private
            // Note: In a real graph DB this is one query. Here we iterate.
            // We check for connections where user_id is the friend's ID (we need to know their ID, not just email)
            // But Connection entity stores user_id (which is UUID) and connected_user_email.
            // We might need to look up by connected_user_email if we don't have their UUID easily, 
            // BUT the Connection entity has `connected_user_id`! Perfect.
            
            if (!friend.connected_user_id) continue;

            const friendConnections = await base44.entities.Connection.filter({ 
                user_id: friend.connected_user_id,
                status: 'accepted' // Only established connections
            });

            for (const fof of friendConnections) {
                // fof = Friend of Friend
                // Skip if private visibility
                if (fof.visibility === 'private') continue;

                // Skip if I already know them
                if (myConnectionEmails.has(fof.connected_user_email)) continue;

                // Add to suggestions
                if (!suggestionsMap.has(fof.connected_user_email)) {
                    suggestionsMap.set(fof.connected_user_email, {
                        email: fof.connected_user_email,
                        name: fof.connected_user_name,
                        avatar: fof.connected_user_avatar,
                        mutual_friends: new Set()
                    });
                }
                suggestionsMap.get(fof.connected_user_email).mutual_friends.add(friend.connected_user_name);
            }
        }

        const suggestions = Array.from(suggestionsMap.values()).map(s => ({
            ...s,
            mutual_count: s.mutual_friends.size,
            mutual_friends_names: Array.from(s.mutual_friends).slice(0, 2) // First 2 names
        })).sort((a, b) => b.mutual_count - a.mutual_count).slice(0, 5);

        return Response.json({ suggestions });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});