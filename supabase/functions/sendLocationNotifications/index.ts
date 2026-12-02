// Sends the trip update for one of the signed-in user's stays right away, if
// it's active today and hasn't gone out yet. The daily job
// (checkDailyArrivals) covers everything else.
import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { sendTripUpdate } from '../_shared/updates.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { locationEventId } = await req.json();
        if (!locationEventId) {
            return Response.json({ error: 'Missing locationEventId' }, { status: 400 });
        }

        // 1. Fetch the location event
        const events = await base44.entities.LocationEvent.filter({ id: locationEventId });
        if (!events || events.length === 0) {
            return Response.json({ error: 'Event not found' }, { status: 404 });
        }
        const event = events[0];

        // Skip if already sent
        if (event.notification_sent) {
            return Response.json({ skipped: true, reason: "Already sent" });
        }

        // Skip private events
        if (event.visibility === 'private') {
            return Response.json({ skipped: true, reason: "Event is private" });
        }

        const today = new Date().toISOString().split('T')[0];

        // Only send if the event overlaps with today (has already started)
        if (event.start_date > today || (event.end_date && event.end_date < today)) {
            return Response.json({ skipped: true, reason: "Event is not active today" });
        }

        // 2. Fetch all connections for this user
        const connections = await base44.entities.Connection.filter({ user_id: user.id });

        // Mark as sent BEFORE sending to prevent duplicate notifications
        // if this function is called multiple times for the same event
        await base44.entities.LocationEvent.update(event.id, { notification_sent: true });

        // 3. Send and record each delivery (see _shared/updates.ts). Text and
        // WhatsApp aren't offered yet; they'll be channels in the same module.
        const summary = await sendTripUpdate(base44.asServiceRole.entities, user, event, connections);

        return Response.json({ success: true, emailsSent: summary.sent, ...summary });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
