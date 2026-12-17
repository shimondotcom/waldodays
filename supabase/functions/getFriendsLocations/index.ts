import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // Only people sharing with you, at their current trip
        const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id });
        const incomingUserIds = [...new Set(incoming.map(c => c.user_id).filter(Boolean))];

        const walLocations = [];
        if (incomingUserIds.length > 0) {
            const [locationResults, userResults] = await Promise.all([
                Promise.all(incomingUserIds.map(id => base44.asServiceRole.entities.LocationEvent.filter({ created_by_id: id }))),
                Promise.all(incomingUserIds.map(id => base44.asServiceRole.entities.User.filter({ id })))
            ]);
            const usersById = new Map(userResults.flat().map(u => [u.id, u]));

            locationResults.forEach((events, idx) => {
                const userId = incomingUserIds[idx];
                const sharer = usersById.get(userId);
                if (!sharer) return;
                const active = events
                    .filter(e => e.end_date >= today && e.visibility !== 'private')
                    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
                if (active && active.coordinates?.lat && active.coordinates?.lng) {
                    walLocations.push({
                        id: `waldo_${userId}`,
                        user_id: userId,
                        relation: 'connection',
                        friend_name: sharer.full_name || sharer.email,
                        friend_email: sharer.email,
                        city: active.city,
                        state: active.state,
                        country: active.country,
                        lat: active.coordinates.lat,
                        lng: active.coordinates.lng,
                        is_home_base: false
                    });
                }
            });
        }

        return Response.json({ locations: walLocations });

    } catch (error) {
        console.error('getFriendsLocations error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
