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

        console.log(`Friend location submitted for token ${token}: ${city}, ${country}`);
        return Response.json({ success: true, requester_name: record.requester_name });

    } catch (error) {
        console.error('submitFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});