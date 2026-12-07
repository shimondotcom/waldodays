import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // 1. Outgoing connections with home base provided
        const outgoing = await base44.entities.Connection.filter({ user_id: user.id });
        const homeBaseLocations = outgoing
            .filter(c => c.home_base_status === 'provided' && c.home_lat && c.home_lng)
            .map(c => {
                const localName = `${c.first_name || ''} ${c.last_name || ''}`.trim();
                return {
                    id: c.id,
                    user_id: c.connected_user_id || null,
                    relation: 'connection',
                    friend_name: localName || c.connected_user_name || c.connected_user_email,
                    friend_email: c.connected_user_email,
                    city: c.home_city,
                    state: c.home_state,
                    country: c.home_country,
                    country_code: c.home_country_code,
                    lat: c.home_lat,
                    lng: c.home_lng,
                    is_home_base: true
                };
            });

        // 2. Incoming Waldo connections with active LocationEvents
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

        // Combine, deduplicating by email (home base takes priority)
        const emailsSeen = new Set(homeBaseLocations.map(l => l.friend_email));
        const combined = [
            ...homeBaseLocations,
            ...walLocations.filter(l => !emailsSeen.has(l.friend_email))
        ];

        return Response.json({ locations: combined });

    } catch (error) {
        console.error('getFriendsLocations error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
