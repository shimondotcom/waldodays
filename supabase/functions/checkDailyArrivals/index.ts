import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';

function sendEmailResend(to, subject, html, fromName) {
    return sendEmail(to, subject, html, fromName || 'Waldo');
}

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

        const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'location_update_email' });
        const emailTemplate = templates.length > 0 ? templates[0] : null;

        if (!emailTemplate) {
            return Response.json({ error: "No email template found" });
        }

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

                const start = new Date(event.start_date);
                const end = event.end_date ? new Date(event.end_date) : new Date('2099-12-31');
                const nights = Math.round(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                const duration = nights <= 0 ? '1 day' : nights === 1 ? '1 night' : nights + ' nights';
                const dateRange = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + 
                    ' - ' + end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

                const profileUrl = owner.username 
                    ? 'https://waldo.community/u/' + owner.username 
                    : 'https://waldo.community';
                
                const userName = owner.full_name || owner.email;
                const primaryImage = (event.images && event.images.length > 0) ? event.images[0] : (event.image_url || '');

                // CRITICAL: Mark as sent BEFORE sending any emails to prevent duplicates
                // from overlapping invocations (race condition protection)
                await base44.asServiceRole.entities.LocationEvent.update(event.id, { 
                    notification_sent: true,
                    notification_date: today
                });

                let notifiedCount = 0;
                const skippedReasons = [];

                for (const connection of connections) {
                    const recipientEmail = connection.connected_user_email;
                    if (!recipientEmail) {
                        skippedReasons.push('no_email');
                        continue;
                    }

                    // Check if the connected user prefers digest over instant
                    let shouldSend = true;
                    let skipReason = '';
                    
                    if (connection.connected_user_id) {
                        try {
                            const connectedUsers = await base44.asServiceRole.entities.User.filter({ id: connection.connected_user_id });
                            if (connectedUsers.length > 0 && connectedUsers[0].notification_frequency 
                                && connectedUsers[0].notification_frequency !== 'instant') {
                                shouldSend = false;
                                skipReason = 'prefers_' + connectedUsers[0].notification_frequency;
                            }
                        } catch (e) {
                            // If can't check preference, default to sending
                        }
                    }

                    if (!shouldSend) {
                        skippedReasons.push(skipReason);
                        continue;
                    }

                    const recipientName = connection.first_name || connection.connected_user_name || 'Friend';

                    let token = connection.unsubscribe_token;
                    if (!token) {
                        token = crypto.randomUUID();
                        await base44.asServiceRole.entities.Connection.update(connection.id, { unsubscribe_token: token });
                    }

                    const unsubscribeUrl = SITE_URL + '/Unsubscribe?token=' + token;

                    // Build email from template
                    let body = emailTemplate.body;
                    body = body.split('{{recipient_name}}').join(recipientName);
                    body = body.split('{{user_name}}').join(userName);
                    body = body.split('{{city}}').join(event.city || '');
                    body = body.split('{{country}}').join(event.country || '');
                    body = body.split('{{url}}').join(profileUrl);
                    body = body.split('{{unsubscribe_url}}').join(unsubscribeUrl);
                    body = body.split('{{duration}}').join(duration);
                    body = body.split('{{date_range}}').join(dateRange);
                    body = body.split('{{image_url}}').join(primaryImage);

                    let subject = emailTemplate.subject;
                    subject = subject.split('{{user_name}}').join(userName);
                    subject = subject.split('{{city}}').join(event.city || '');

                    try {
                        await sendEmailResend(recipientEmail, subject, body, 'Waldo');
                        notifiedCount++;
                        sentCount++;
                        console.log(`[checkDailyArrivals] Sent to ${recipientEmail}`);
                        // Small delay to avoid hitting Resend rate limits
                        await new Promise(resolve => setTimeout(resolve, 250));
                    } catch (emailErr) {
                        console.error(`[checkDailyArrivals] FAILED to send to ${recipientEmail}:`, emailErr.message);
                        skippedReasons.push('email_failed:' + emailErr.message.substring(0, 50));
                    }
                }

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
