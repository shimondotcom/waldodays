import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { currentPlace } from '../_shared/currentPlace.ts';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
};

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const base44 = createClientFromRequest(req);
        const { profile_id } = await req.json();

        // Text only: an object would be read as a search condition (entities.js)
        // and match people whose link the caller doesn't have.
        if (!profile_id || typeof profile_id !== 'string') {
            return Response.json({ error: 'profile_id is required' }, { status: 400, headers: corsHeaders });
        }

        // Find user by profile_id
        const users = await base44.asServiceRole.entities.User.filter({ profile_id });
        const user = users?.[0];

        if (!user) {
            return Response.json({ error: 'Profile not found' }, { status: 404, headers: corsHeaders });
        }

        // Every trip is private, so this is the only thing anyone else sees:
        // the city you're in today, or the last one you were in. Calendar trips
        // you haven't confirmed yet don't count. See _shared/currentPlace.ts.
        const allEvents = await base44.asServiceRole.entities.LocationEvent.filter({ created_by_id: user.id });
        const { location, isCurrent } = currentPlace(allEvents);

        const profileUrl = `https://waldodays.com/u/${profile_id}`;

        return Response.json({
            city: location?.city || null,
            country: location?.country || null,
            country_code: location?.country_code || null,
            is_current: isCurrent,
            profile_url: profileUrl,
            owner_name: user.display_name || user.full_name || 'A Waldo traveler',
        }, { headers: corsHeaders });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }
});
