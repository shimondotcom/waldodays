import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { sendTripUpdate } from '../_shared/updates.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        const today = new Date().toISOString().split('T')[0];
        console.log(`[checkDailyArrivals] Running for date: ${today}`);

        const pendingEvents = await base44.asServiceRole.entities.LocationEvent.filter({ notification_sent: false });
        
        if (!pendingEvents || pendingEvents.length === 0) {
            return Response.json({ message: "No pending events found" });
        }

        console.log(`[checkDailyArrivals] Found ${pendingEvents.length} pending events`);

        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

        // An arrival notification belongs to the day the stay starts. Older unsent
        // events must never fire later, otherwise a backlog sends several emails
        // in a single run.
        const arrivingNow = pendingEvents.filter(ev => {
            if (ev.start_date !== today && ev.start_date !== yesterday) return false;
            if (ev.end_date && ev.end_date < today) return false;
            if (ev.visibility === 'private') return false;
            return true;
        });

        // One arrival email per person per run: keep only their current stay.
        const currentStayByOwner = new Map();
        for (const ev of arrivingNow) {
            const previous = currentStayByOwner.get(ev.created_by);
            const key = `${ev.start_date}|${ev.created_date || ''}`;
            const previousKey = previous ? `${previous.start_date}|${previous.created_date || ''}` : '';
            if (!previous || key > previousKey) currentStayByOwner.set(ev.created_by, ev);
        }
        const activeToday = [...currentStayByOwner.values()];

        console.log(`[checkDailyArrivals] ${activeToday.length} events active today`);

        let sentCount = 0;
        let skippedCount = 0;
        const results = [];

        for (const event of activeToday) {
            const eventResult = {
                eventId: event.id,
                city: event.city,
                created_by: event.created_by,
                status: 'processing'
            };

            try {
                const owners = await base44.asServiceRole.entities.User.filter({ email: event.created_by });
                if (owners.length === 0) {
                    eventResult.status = 'skipped_no_owner';
                    skippedCount++;
                    results.push(eventResult);
                    continue;
                }
                const owner = owners[0];
                eventResult.owner = owner.email;

                const connections = await base44.asServiceRole.entities.Connection.filter({ user_id: owner.id });
                if (connections.length === 0) {
                    eventResult.status = 'skipped_no_connections';
                    skippedCount++;
                    results.push(eventResult);
                    continue;
                }
                eventResult.totalConnections = connections.length;

                // CRITICAL: Mark as sent BEFORE sending any emails to prevent duplicates
                // from overlapping invocations (race condition protection)
                await base44.asServiceRole.entities.LocationEvent.update(event.id, {
                    notification_sent: true,
                    notification_date: today
                });

                // Sends and records each delivery (see _shared/updates.ts).
                const summary = await sendTripUpdate(base44.asServiceRole.entities, owner, event, connections, { delayMs: 250 });
                sentCount += summary.sent;
                const notifiedCount = summary.sent;
                const skippedReasons = summary;

                eventResult.status = 'notified';
                eventResult.notifiedCount = notifiedCount;
                eventResult.skippedReasons = skippedReasons;
                results.push(eventResult);

            } catch (err) {
                console.error(`Error processing event ${event.id}:`, err.message, err.stack);
                eventResult.status = 'error';
                eventResult.error = err.message;
                results.push(eventResult);
            }
        }

        return Response.json({ 
            success: true, 
            date: today,
            totalPending: pendingEvents.length,
            activeToday: activeToday.length,
            emailsSent: sentCount,
            skippedCount,
            results
        });

    } catch (error) {
        console.error("[checkDailyArrivals] Fatal error:", error.message);
        return Response.json({ error: error.message }, { status: 500 });
    }
}, { internal: true });
