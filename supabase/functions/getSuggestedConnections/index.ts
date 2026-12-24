import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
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
        // Only friends who added you too: adding someone mustn't show you their contacts.
        const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id });
        const addedMe = new Set(incoming.map(c => c.user_id));
        const friendsToScan = myConnections.filter(c => addedMe.has(c.connected_user_id)).slice(0, 10);

        // One parallel batch instead of one round-trip per friend
        const friendConnectionLists = await Promise.all(
            friendsToScan.map(friend => base44.asServiceRole.entities.Connection.filter({
                user_id: friend.connected_user_id,
                status: 'accepted' // Only established connections
            }))
        );

        const suggestionsMap = new Map();

        friendConnectionLists.forEach((friendConnections, idx) => {
            const friend = friendsToScan[idx];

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
        });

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
