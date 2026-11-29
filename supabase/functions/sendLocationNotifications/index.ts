import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';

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

        // 2. Fetch all connections for this user (no status filter — Connection has no status field)
        const connections = await base44.entities.Connection.filter({ 
            user_id: user.id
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
        const end = event.end_date ? new Date(event.end_date) : new Date('2099-12-31');
        const nights = Math.round(Math.abs(end - start) / (1000 * 60 * 60 * 24));
        const duration = nights <= 0 ? '1 day' : nights === 1 ? '1 night' : `${nights} nights`;
        const dateRange = `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

        // Mark as sent BEFORE sending to prevent duplicate notifications
        // if this function is called multiple times for the same event
        await base44.entities.LocationEvent.update(event.id, { notification_sent: true });

        // 4. Iterate and send
        for (const connection of connections) {
            const recipientEmail = connection.connected_user_email;
            
            if (!recipientEmail) continue;

            // Check if the connected user has a notification frequency preference
            let shouldSendInstant = true;
            if (connection.connected_user_id) {
                try {
                    const connectedUsers = await base44.asServiceRole.entities.User.filter({ id: connection.connected_user_id });
                    if (connectedUsers.length > 0) {
                        const connectedUser = connectedUsers[0];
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

            const unsubscribeUrl = `${SITE_URL}/Unsubscribe?token=${token}`;

            // Send Email
            if (emailTemplate) {
                let body = emailTemplate.body;
                body = body.replaceAll('{{recipient_name}}', recipientName);
                body = body.replaceAll('{{user_name}}', user.full_name || user.email);
                body = body.replaceAll('{{city}}', event.city);
                body = body.replaceAll('{{country}}', event.country);
                const profileUrl = user.username 
                    ? `https://waldo.community/u/${user.username}` 
                    : `https://waldo.community`;
                body = body.replaceAll('{{url}}', profileUrl);
                body = body.replaceAll('{{unsubscribe_url}}', unsubscribeUrl);
                body = body.replaceAll('{{duration}}', duration);
                body = body.replaceAll('{{date_range}}', dateRange);
                
                const primaryImage = (event.images && event.images.length > 0) ? event.images[0] : event.image_url;
                
                if (primaryImage) {
                    body = body.replaceAll('{{image_url}}', primaryImage);
                } else {
                    body = body.replaceAll('{{image_url}}', '');
                }

                let subject = emailTemplate.subject;
                subject = subject.replaceAll('{{user_name}}', user.full_name || user.email);
                subject = subject.replaceAll('{{city}}', event.city);

                const res = await base44.functions.invoke('sendEmailResend', {
                    to: recipientEmail,
                    subject: subject,
                    html: body,
                    from_name: "Waldo"
                });

                if (res.data && res.data.error) {
                    console.error(`Failed to send email to ${recipientEmail}:`, res.data.error);
                } else {
                    emailCount++;
                }
            }

            // Send SMS (Placeholder)
            if (connection.receives_sms_updates && recipientPhone && smsTemplate) {
                let smsBody = smsTemplate.body;
                smsBody = smsBody.replaceAll('{{user_name}}', user.full_name || user.email);
                smsBody = smsBody.replaceAll('{{city}}', event.city);
                smsBody = smsBody.replaceAll('{{country}}', event.country);
                smsBody = smsBody.replaceAll('{{url}}', `${SITE_URL}/map`);
                
                console.log(`[SMS Mock] To: ${recipientPhone}, Body: ${smsBody}`);
                smsCount++;
            }
        }

        return Response.json({ 
            success: true, 
            emailsSent: emailCount, 
            smsQueued: smsCount 
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
