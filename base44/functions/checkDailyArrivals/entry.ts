import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    const errors = [];
    
    try {
        const base44 = createClientFromRequest(req);
        
        const today = new Date().toISOString().split('T')[0];
        console.log(`[checkDailyArrivals] Running for date: ${today}`);

        const pendingEvents = await base44.asServiceRole.entities.LocationEvent.filter({ notification_sent: false });
        
        if (!pendingEvents || pendingEvents.length === 0) {
            return Response.json({ message: "No pending events found" });
        }

        console.log(`[checkDailyArrivals] Found ${pendingEvents.length} pending events`);

        const activeToday = pendingEvents.filter(ev => {
            if (ev.start_date > today) return false;
            if (ev.end_date && ev.end_date < today) return false;
            if (ev.visibility === 'private') return false;
            return true;
        });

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
                const diffTime = Math.abs(end.getTime() - start.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                const duration = diffDays + ' day' + (diffDays > 1 ? 's' : '');
                const dateRange = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + 
                    ' - ' + end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

                const profileUrl = owner.username 
                    ? 'https://waldo.community/u/' + owner.username 
                    : 'https://waldo.community';
                
                const userName = owner.full_name || owner.email;
                const primaryImage = (event.images && event.images.length > 0) ? event.images[0] : (event.image_url || '');

                let notifiedCount = 0;
                const skippedReasons = [];

                for (const connection of connections) {
                    const recipientEmail = connection.connected_user_email;
                    console.log(`[checkDailyArrivals] Connection: email=${recipientEmail}, name=${connection.connected_user_name}`);
                    
                    if (!recipientEmail) {
                        skippedReasons.push('no_email');
                        continue;
                    }

                    let shouldSend = true;
                    let skipReason = '';
                    
                    if (connection.connected_user_id) {
                        try {
                            const connectedUsers = await base44.asServiceRole.entities.User.filter({ id: connection.connected_user_id });
                            if (connectedUsers.length > 0 && connectedUsers[0].notification_frequency && connectedUsers[0].notification_frequency !== 'instant') {
                                shouldSend = false;
                                skipReason = 'prefers_digest';
                            }
                        } catch (e) {
                            console.error("Error checking user preference:", e.message);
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

                    const unsubscribeUrl = 'https://waldo.app/Unsubscribe?token=' + token;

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

                    console.log(`[checkDailyArrivals] Attempting to send to ${recipientEmail}...`);

                    try {
                        const res = await base44.functions.invoke('sendEmailResend', {
                            to: recipientEmail,
                            subject: subject,
                            html: body,
                            from_name: "Waldo"
                        });
                        console.log(`[checkDailyArrivals] sendEmailResend response:`, JSON.stringify(res.data));
                        notifiedCount++;
                        sentCount++;
                    } catch (emailErr) {
                        console.error(`[checkDailyArrivals] sendEmailResend FAILED for ${recipientEmail}:`, emailErr.message);
                        skippedReasons.push('email_failed:' + emailErr.message);
                    }
                }

                // Only mark as sent if at least one email went through
                if (notifiedCount > 0) {
                    await base44.asServiceRole.entities.LocationEvent.update(event.id, { notification_sent: true });
                }

                eventResult.status = 'notified';
                eventResult.notifiedCount = notifiedCount;
                eventResult.skippedReasons = skippedReasons;
                results.push(eventResult);

            } catch (err) {
                console.error(`Error processing event ${event.id}:`, err.message, err.stack);
                eventResult.status = 'error';
                eventResult.error = err.message;
                errors.push({ eventId: event.id, error: err.message });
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
            errors,
            results
        });

    } catch (error) {
        console.error("[checkDailyArrivals] Fatal error:", error.message);
        return Response.json({ error: error.message, stack: error.stack }, { status: 500 });
    }
});