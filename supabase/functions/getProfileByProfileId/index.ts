import { createClientFromRequest, serve } from '../_shared/compat.ts';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
};

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const base44 = createClientFromRequest(req);
        const { profile_id } = await req.json();

        if (!profile_id) {
            return Response.json({ error: 'profile_id is required' }, { status: 400, headers: corsHeaders });
        }

        // First try to find by custom username, then fall back to profile_id
        let users = await base44.asServiceRole.entities.User.filter({ username: profile_id });
        if (!users || users.length === 0) {
            users = await base44.asServiceRole.entities.User.filter({ profile_id });
        }
        const user = users?.find(u => !u.deleted);

        if (!user) {
            return Response.json({ error: 'Profile not found' }, { status: 404, headers: corsHeaders });
        }

        const allEvents = await base44.asServiceRole.entities.LocationEvent.filter({ created_by: user.email });
        // Public trips only, and only the fields a public page needs (the raw rows
        // also carry the owner's email and internal flags).
        const publicEvents = allEvents
            .filter(e => e.visibility === 'public')
            .map(({ id, city, state, state_code, country, country_code, start_date, end_date, coordinates, is_precise, description, images, image_url }) =>
                ({ id, city, state, state_code, country, country_code, start_date, end_date, coordinates, is_precise, description, images, image_url }));
        publicEvents.sort((a, b) => new Date(b.start_date) - new Date(a.start_date));

        // Never return the owner's email address: this endpoint is public.
        return Response.json({
            events: publicEvents,
            owner_name: user.display_name || user.full_name || 'A Waldo traveler',
            owner_avatar: user.avatar || null,
        }, { headers: corsHeaders });

    } catch (error) {
        console.error('getProfileByProfileId error:', error);
        return Response.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }
});
