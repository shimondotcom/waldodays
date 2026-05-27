import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
};

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const base44 = createClientFromRequest(req);
        const { profile_id } = await req.json();

        if (!profile_id) {
            return Response.json({ error: 'profile_id is required' }, { status: 400, headers: corsHeaders });
        }

        // Find user by profile_id
        const users = await base44.asServiceRole.entities.User.filter({ profile_id });
        const user = users?.[0];

        if (!user) {
            return Response.json({ error: 'Profile not found' }, { status: 404, headers: corsHeaders });
        }

        // Get all public location events for this user
        const allEvents = await base44.asServiceRole.entities.LocationEvent.filter({ created_by: user.email });
        const publicEvents = allEvents.filter(e => e.visibility === 'public');

        // Find the current active location (today falls within start_date and end_date)
        const today = new Date().toISOString().split('T')[0];
        const currentEvent = publicEvents.find(e => e.start_date <= today && e.end_date >= today);

        // If no active event, find the most recent past one
        const pastEvents = publicEvents
            .filter(e => e.end_date < today)
            .sort((a, b) => new Date(b.end_date) - new Date(a.end_date));

        const location = currentEvent || pastEvents[0] || null;

        // Build the profile URL from the request URL (strip /functions/v1/getCurrentLocation)
        const reqUrl = new URL(req.url);
        const baseUrl = `${reqUrl.protocol}//${reqUrl.host}`.replace('/functions/v1', '');
        const profileUrl = `${baseUrl}/u/${profile_id}`;

        return Response.json({
            city: location?.city || null,
            country: location?.country || null,
            country_code: location?.country_code || null,
            is_current: !!currentEvent,
            profile_url: profileUrl,
            owner_name: user.full_name || user.email,
        }, { headers: corsHeaders });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }
});