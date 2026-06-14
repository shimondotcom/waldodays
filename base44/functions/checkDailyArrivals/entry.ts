import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        // Use service role so we can process events for ALL users
        const today = new Date().toISOString().split('T')[0];
        console.log(`[checkDailyArrivals] Running for date: ${today}`);

        // 1. Find ALL location events that overlap with today and haven't been notified
        // Strategy: fetch events where start_date <= today AND notification_sent is false
        // We'll filter end_date in code since we can't do compound queries easily
        const pendingEvents = await base44.asServiceRole.entities.LocationEvent.filter({ notification_sent: false });
        
        if (!pendingEvents || pendingEvents.length === 0) {
            return Response.json({ message: "No pending events found" });
        }

        console.log(`[checkDailyArrivals] Found ${pendingEvents.length} pending events`);

        // 2. Filter to only events that are active today (start_date <= today <= end_date)
        const activeToday = pendingEvents.filter(ev => {
            if (ev.start_date > today) return false;
            if (ev.end_date && ev.end_date < today) return false;
            if (ev.visibility === 'private') return false;
            return true;
        });

        console.log(`[checkDailyArrivals] ${activeToday.length} events active today`);

        let sentCount = 0;
        let skippedCount = 0;
        const results = [];

        // 3. For each active event, find the owner and send to their connections
        for (const event of activeToday) {
            try {
                // Look up the event owner by email
                const owners = await base44.asServiceRole.entities.User.filter({ email: event.created_by });
                if (owners.length === 0) {
                    console.log(`[checkDailyArrivals] Skipping event ${event.id} — owner not found: ${event.created_by}`);
                    skippedCount++;
                    continue;
                }
                const owner = owners[0];

                // Get the owner's connections
                const connections = await base44.asServiceRole.entities.Connection.filter({ 
                    user_id: owner.id 
                });

                if (connections.length === 0) {
                    console.log(`[checkDailyArrivals] Skipping event ${event.id} — no connections for ${owner.email}`);
                    skippedCount++;
                    continue;
                }

                // Get email template
                const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'location_update_email' });
                const emailTemplate = templates.length > 0 ? templates[0] : null;

                if (!emailTemplate) {
                    console.log(`[checkDailyArrivals] No email template found, skipping`);
                    skippedCount++;
                    continue;
                }

                // Calculate date info
                const start = new Date(event.start_date);
                const end = event.end_date ? new Date(event.end_date) : new Date('2099-12-31');
                const diffTime = Math.abs(end - start);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                const duration = `${diffDays} day${diffDays > 1 ? 's' : ''}`;
                const dateRange = `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

                const profileUrl = owner.username 
                    ? `https://waldo.community/u/${owner.username}` 
                    : `https://waldo.community`;

                for (const connection of connections) {
                    const recipientEmail = connection.connected_user_email;
                    if (!recipientEmail) continue;

                    // Check notification frequency preference
                    let shouldSend = true;
                    if (connection.connected_user_id) {
                        try {
                            const connectedUsers = await base44.asServiceRole.entities.User.filter({ id: connection.connected_user_id });
                            if (connectedUsers.length > 0) {
                                const connectedUser = connectedUsers[0];
                                if (connectedUser.notification_frequency && connectedUser.notification_frequency !== 'instant') {
                                    shouldSend = false;
                                }
                            }
                        } catch (e) {
                            console.error("Error checking user preference:", e);
                        }
                    }

                    if (!shouldSend) {
                        console.log(`[checkDailyArrivals] Skipping ${recipientEmail} — prefers digest`);
                        continue;
                    }

                    const recipientName = connection.first_name || connection.connected_user_name || 'Friend';

                    // Ensure unsubscribe token exists
                    let token = connection.unsubscribe_token;
                    if (!token) {
                        token = crypto.randomUUID();
                        await base44.asServiceRole.entities.Connection.update(connection.id, { unsubscribe_token: token });
                    }

                    const unsubscribeUrl = `https://waldo.app/Unsubscribe?token=${token}`;

                    let body = emailTemplate.body;
                    body = body.replaceAll('{{recipient_name}}', recipientName);
                    body = body.replaceAll('{{user_name}}', owner.full_name || owner.email);
                    body = body.replaceAll('{{city}}', event.city);
                    body = body.replaceAll('{{country}}', event.country);
                    body = body.replaceAll('{{url}}', profileUrl);
                    body = body.replaceAll('{{unsubscribe_url}}', unsubscribeUrl);
                    body = body.replaceAll('{{duration}}', duration);
                    body = body.replaceAll('{{date_range}}', dateRange);
                    
                    const primaryImage = (event.images && event.images.length > 0) ? event.images[0] : event.image_url;
                    body = body.replaceAll('{{image_url}}', primaryImage || '');

                    let subject = emailTemplate.subject;
                    subject = subject.replaceAll('{{user_name}}', owner.full_name || owner.email);
                    subject = subject.replaceAll('{{city}}', event.city);

                    await base44.functions.invoke('sendEmailResend', {
                        to: recipientEmail,
                        subject: subject,
                        html: body,
                        from_name: "Waldo"
                    });

                    sentCount++;
                }

                // Mark event as notified
                await base44.asServiceRole.entities.LocationEvent.update(event.id, { notification_sent: true });

                results.push({
                    eventId: event.id,
                    owner: owner.email,
                    city: event.city,
                    connectionsNotified: connections.filter(c => c.connected_user_email).length
                });

            } catch (err) {
                console.error(`[checkDailyArrivals] Error processing event ${event.id}:`, err);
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
        console.error("[checkDailyArrivals] Fatal error:", error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});