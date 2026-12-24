import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { currentPlace } from '../_shared/currentPlace.ts';
import { travelHistory } from '../../../src/lib/travelHistory.js';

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

        // Text only: an object would be read as a search condition (entities.js)
        // and match people whose link the caller doesn't have.
        if (!profile_id || typeof profile_id !== 'string') {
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

        // Trips are private: the public profile shows only where the person is
        // now (the same line as their email signature). If they turned on their
        // travel history, it also gets the codes of the countries and US states
        // they've stayed in, minus the ones they hid. No dates, cities, counts
        // or trip details.
        const allEvents = await base44.asServiceRole.entities.LocationEvent.filter({ created_by_id: user.id });
        const { location, isCurrent } = currentPlace(allEvents);

        // Never return the owner's email address: this endpoint is public.
        return Response.json({
            current: location ? {
                city: location.city || null,
                country: location.country || null,
                country_code: location.country_code || null,
                is_current: isCurrent,
            } : null,
            travel: user.travel_history_public === true
                ? travelHistory(allEvents, { hidden: user.travel_history_hidden })
                : null,
            owner_name: user.display_name || user.full_name || 'A Waldo traveler',
            owner_avatar: user.avatar || null,
        }, { headers: corsHeaders });

    } catch (error) {
        console.error('getProfileByProfileId error:', error);
        return Response.json({ error: error.message }, { status: 500, headers: corsHeaders });
    }
});
