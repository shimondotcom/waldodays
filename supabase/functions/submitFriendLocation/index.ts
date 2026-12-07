import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { STAYS, stayUntil } from '../_shared/whereAreYou.js';

// The answer to "Where are you?" (the link in the email; no account needed).
// stay: how long they're there (see STAYS). "home" saves where they live;
// anything else is kept until it ends, then drops off the asker's map.
// Older home-base links send no stay, which counts as "home".
serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { token, city, state, country, country_code, lat, lng, stay = 'home' } = await req.json();

        if (!token || !city || !country) {
            return Response.json({ error: 'token, city, and country are required' }, { status: 400 });
        }
        if (!STAYS.some(s => s.key === stay)) {
            return Response.json({ error: 'Unknown stay' }, { status: 400 });
        }

        // The one-time link: cleared once answered, so it works once.
        const connections = await base44.asServiceRole.entities.Connection.filter({ home_base_request_token: token });
        if (!connections || connections.length === 0) {
            return Response.json({ error: 'This link has already been used or has expired.' }, { status: 404 });
        }
        const connection = connections[0];

        const now = new Date();
        const place = {
            city,
            state: state || '',
            country,
            country_code: country_code || '',
            lat: lat ?? null,
            lng: lng ?? null,
        };
        const answered = { home_base_status: 'provided', home_base_request_token: null };
        // "I live here" replaces where they live and ends any stay; a stay
        // leaves where they live as it was.
        const update = stay === 'home'
            ? {
                ...answered,
                home_city: place.city, home_state: place.state, home_country: place.country,
                home_country_code: place.country_code, home_lat: place.lat, home_lng: place.lng,
                here_city: null, here_state: null, here_country: null, here_country_code: null,
                here_lat: null, here_lng: null, here_until: null, here_shared_at: now.toISOString(),
            }
            : {
                ...answered,
                here_city: place.city, here_state: place.state, here_country: place.country,
                here_country_code: place.country_code, here_lat: place.lat, here_lng: place.lng,
                here_until: stayUntil(stay, now).toISOString(), here_shared_at: now.toISOString(),
            };
        await base44.asServiceRole.entities.Connection.update(connection.id, update);

        const users = await base44.asServiceRole.entities.User.filter({ id: connection.user_id });
        const requesterName = users[0]?.display_name || users[0]?.full_name || 'your friend';

        console.log(`Where are you? answered for connection ${connection.id}: ${city}, ${country} (${stay})`);
        return Response.json({ success: true, requester_name: requesterName, until: update.here_until || null });

    } catch (error) {
        console.error('submitFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
