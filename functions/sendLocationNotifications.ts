import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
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

        // CHECK: Only send if event has started and hasn't been sent yet
        const today = new Date().toISOString().split('T')[0];
        if (event.start_date > today) {
            return Response.json({ skipped: true, reason: "Future event" });
        }
        if (event.notification_sent) {
            return Response.json({ skipped: true, reason: "Already sent" });
        }

        // 2. Fetch connections who should receive updates
        // We want accepted connections.
        // Note: "receives_sms_updates" is a property, but for emails we might assume all accepted connections get them?
        // Or maybe we should check if there's a "receives_email_updates" (which doesn't exist yet).
        // For now, we'll send emails to all accepted connections.
        const connections = await base44.entities.Connection.filter({ 
            user_id: user.id, 
            status: 'accepted' 
        });

        // 3. Fetch email template
        const templates = await base44.entities.EmailTemplate.filter({ name: 'location_update_email' });
        const emailTemplate = templates.length > 0 ? templates[0] : null;

        const smsTemplates = await base44.entities.EmailTemplate.filter({ name: 'location_update_sms' });
        const smsTemplate = smsTemplates.length > 0 ? smsTemplates[0] : null;

        let emailCount = 0;
        let smsCount = 0;

        // Calculate Duration
        const start = new Date(event.start_date);
        const end = new Date(event.end_date);
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // Inclusive
        const duration = `${diffDays} day${diffDays > 1 ? 's' : ''}`;
        const dateRange = `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

        // 4. Iterate and send
        for (const connection of connections) {
            const recipientEmail = connection.connected_user_email;
            
            // Check user preference for notification frequency
            // Use Service Role to check connected user's preference
            let shouldSendInstant = true;
            if (connection.connected_user_id) {
                try {
                    const connectedUsers = await base44.asServiceRole.entities.User.filter({ id: connection.connected_user_id });
                    if (connectedUsers.length > 0) {
                        const connectedUser = connectedUsers[0];
                        // Default to 'instant' if not set
                        if (connectedUser.notification_frequency && connectedUser.notification_frequency !== 'instant') {
                            shouldSendInstant = false;
                        }
                    }
                } catch (e) {
                    console.error("Error checking user preference:", e);
                }
            }

            if (!shouldSendInstant) {
                console.log(`Skipping instant email for ${recipientEmail} (User prefers digest)`);
                continue;
            }

            const recipientPhone = connection.mobile_phone;
            const recipientName = connection.first_name || connection.connected_user_name || 'Friend';
            
            // Ensure unsubscribe_token exists
            let token = connection.unsubscribe_token;
            if (!token) {
                token = crypto.randomUUID();
                await base44.entities.Connection.update(connection.id, { unsubscribe_token: token });
            }

            const unsubscribeUrl = `https://waldo.app/Unsubscribe?token=${token}`;

            // Send Email
            if (recipientEmail && emailTemplate) {
                let body = emailTemplate.body;
                body = body.replaceAll('{{recipient_name}}', recipientName);
                body = body.replaceAll('{{user_name}}', user.full_name || user.email);
                body = body.replaceAll('{{city}}', event.city);
                body = body.replaceAll('{{country}}', event.country);
                body = body.replaceAll('{{url}}', `https://waldo.app/Map`); // Link to Map page
                body = body.replaceAll('{{unsubscribe_url}}', unsubscribeUrl);
                body = body.replaceAll('{{duration}}', duration);
                body = body.replaceAll('{{date_range}}', dateRange);
                
                if (event.image_url) {
                    body = body.replaceAll('{{image_url}}', event.image_url);
                    // Optional: Add an image tag if user hasn't manually added the variable but we want to be helpful (risky if layout breaks)
                    // Ideally, we just provide the variable. But let's add a conditional block for email clients
                    // if the template supports it. For now, just replacing the variable is safe.
                } else {
                    body = body.replaceAll('{{image_url}}', '');
                }

                let subject = emailTemplate.subject;
                subject = subject.replaceAll('{{user_name}}', user.full_name || user.email);
                subject = subject.replaceAll('{{city}}', event.city);

                // Using Core.SendEmail
                await base44.integrations.Core.SendEmail({
                    to: recipientEmail,
                    subject: subject,
                    body: body,
                    from_name: "Waldo"
                });
                emailCount++;
            }

            // Send SMS (Placeholder logic)
            if (connection.receives_sms_updates && recipientPhone && smsTemplate) {
                 // We don't have an SMS integration yet, so we log this.
                 // If we had one, we'd format the body and send.
                 let smsBody = smsTemplate.body;
                 smsBody = smsBody.replaceAll('{{user_name}}', user.full_name || user.email);
                 smsBody = smsBody.replaceAll('{{city}}', event.city);
                 smsBody = smsBody.replaceAll('{{country}}', event.country);
                 smsBody = smsBody.replaceAll('{{url}}', `https://waldo.app/Map`);
                 
                 console.log(`[SMS Mock] To: ${recipientPhone}, Body: ${smsBody}`);
                 smsCount++;
            }
        }

        // Mark as sent
        await base44.entities.LocationEvent.update(event.id, { notification_sent: true });

        return Response.json({ 
            success: true, 
            emailsSent: emailCount, 
            smsQueued: smsCount 
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});