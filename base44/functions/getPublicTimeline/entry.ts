import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Public endpoint — no auth required
// Returns Shimon's full location timeline sorted by most recent
Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        // Find Shimon's user account
        const users = await base44.asServiceRole.entities.User.filter({ email: 'hello@waldodays.com' });
        if (users.length === 0) {
            return Response.json({ error: 'Not found' }, { status: 404 });
        }
        const shimon = users[0];

        // Fetch all non-private location events created by Shimon
        const allEvents = await base44.asServiceRole.entities.LocationEvent.list('-start_date', 200);
        const events = allEvents.filter(e => e.created_by === shimon.email && (e.visibility === 'public' || e.visibility === 'connections' || !e.visibility));

        return Response.json({ events });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});