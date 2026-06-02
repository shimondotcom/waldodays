import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { token, city, state, country, country_code, lat, lng, duration_days } = await req.json();

        if (!token || !city || !country || !duration_days) {
            return Response.json({ error: 'token, city, country, and duration_days are required' }, { status: 400 });
        }

        // Find the pending record by token
        const records = await base44.asServiceRole.entities.FriendLocation.filter({ request_token: token });
        if (!records || records.length === 0) {
            return Response.json({ error: 'Invalid or expired token' }, { status: 404 });
        }

        const record = records[0];
        if (record.status !== 'pending') {
            return Response.json({ error: 'This request has already been fulfilled' }, { status: 400 });
        }

        // Calculate expiry date
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + duration_days);
        const expiresAtStr = expiresAt.toISOString().split('T')[0];

        await base44.asServiceRole.entities.FriendLocation.update(record.id, {
            city,
            state: state || '',
            country,
            country_code: country_code || '',
            lat: lat || null,
            lng: lng || null,
            duration_days,
            expires_at: expiresAtStr,
            status: 'shared'
        });

        // Log activity for the requester
        await base44.asServiceRole.entities.Activity.create({
            user_id: record.requester_id,
            type: 'location_shared',
            friend_location_id: record.id,
            friend_name: record.friend_name || '',
            friend_email: record.friend_email,
            location_city: city,
            location_state: state || '',
            location_country: country,
            metadata: {
                city,
                state: state || '',
                country,
                submitted_at: new Date().toISOString()
            }
        });

        console.log(`Friend location submitted for token ${token}: ${city}, ${country}`);
        return Response.json({ success: true, requester_name: record.requester_name });

    } catch (error) {
        console.error('submitFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});