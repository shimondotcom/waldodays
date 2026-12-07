import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { connectionPlace } from '../_shared/whereAreYou.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // 1. Outgoing connections: what they told you ("Where are you?" answer
        //    while it lasts, else where they live).
        const outgoing = await base44.entities.Connection.filter({ user_id: user.id });
        const homeBaseLocations = outgoing
            .map(c => ({ c, place: connectionPlace(c) }))
            .filter(({ place }) => place && place.lat != null && place.lng != null)
            .map(({ c, place }) => {
                const localName = `${c.first_name || ''} ${c.last_name || ''}`.trim();
                return {
                    id: c.id,
                    user_id: c.connected_user_id || null,
                    relation: 'connection',
                    friend_name: localName || c.connected_user_name || c.connected_user_email,
                    friend_email: c.connected_user_email,
                    city: place.city,
                    state: place.state,
                    country: place.country,
                    country_code: place.country_code,
                    lat: place.lat,
                    lng: place.lng,
                    is_home_base: place.is_home_base,
                    until: place.until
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

        // One pin per person: a fresh "Where are you?" answer, then a trip
        // they're sharing, then where they live.
        const fresh = homeBaseLocations.filter(l => !l.is_home_base);
        const homes = homeBaseLocations.filter(l => l.is_home_base);
        const freshEmails = new Set(fresh.map(l => l.friend_email));
        const trips = walLocations.filter(l => !freshEmails.has(l.friend_email));
        const placed = new Set([...freshEmails, ...trips.map(l => l.friend_email)]);
        const combined = [...fresh, ...trips, ...homes.filter(l => !placed.has(l.friend_email))];

        return Response.json({ locations: combined });

    } catch (error) {
        console.error('getFriendsLocations error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
