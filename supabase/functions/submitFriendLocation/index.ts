import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { token, city, state, country, country_code, lat, lng } = await req.json();

        if (!token || !city || !country) {
            return Response.json({ error: 'token, city, and country are required' }, { status: 400 });
        }

        // Find the connection by home_base_request_token
        const connections = await base44.asServiceRole.entities.Connection.filter({ home_base_request_token: token });
        if (!connections || connections.length === 0) {
            return Response.json({ error: 'Invalid or expired token' }, { status: 404 });
        }

        const connection = connections[0];
        if (connection.home_base_status === 'provided') {
            return Response.json({ error: 'Home base has already been set' }, { status: 400 });
        }

        // Update the connection with home base data
        await base44.asServiceRole.entities.Connection.update(connection.id, {
            home_city: city,
            home_state: state || '',
            home_country: country,
            home_country_code: country_code || '',
            home_lat: lat || null,
            home_lng: lng || null,
            home_base_status: 'provided',
            home_base_request_token: null
        });

        // Fetch requester's name
        const users = await base44.asServiceRole.entities.User.filter({ id: connection.user_id });
        const requesterName = users[0]?.full_name || 'your friend';

        console.log(`Home base submitted for connection ${connection.id}: ${city}, ${country}`);
        return Response.json({ success: true, requester_name: requesterName });

    } catch (error) {
        console.error('submitFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
