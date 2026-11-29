import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        const todayStr = new Date().toISOString().split('T')[0];

        // Find all locations expiring today that haven't had a reminder sent
        const expiringToday = await base44.asServiceRole.entities.LocationEvent.filter({
            end_date: todayStr,
            reminder_sent: false
        });

        if (!expiringToday || expiringToday.length === 0) {
            return Response.json({ message: "No locations expiring today", remindersSent: 0 });
        }

        // Get the email template
        const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'location_expiry_reminder' });
        const template = templates.length > 0 ? templates[0] : null;

        if (!template) {
            console.error("Email template 'location_expiry_reminder' not found");
            return Response.json({ error: "Email template 'location_expiry_reminder' not found" }, { status: 500 });
        }

        let sentCount = 0;

        for (const event of expiringToday) {
            const userEmail = event.created_by;

            // Check if user has an upcoming trip starting on or after today
            const futureLocations = await base44.asServiceRole.entities.LocationEvent.filter({
                created_by: userEmail,
                start_date: event.end_date
            });

            // Filter out the current event itself and past events
            const hasUpcomingTrip = futureLocations.some(
                loc => loc.id !== event.id && loc.start_date >= event.end_date
            );

            if (hasUpcomingTrip) {
                // Mark as sent so we don't keep checking, but skip the email
                await base44.asServiceRole.entities.LocationEvent.update(event.id, { reminder_sent: true });
                console.log(`Skipped reminder for ${userEmail} in ${event.city} — has upcoming trip`);
                continue;
            }

            // Get user's name
            const users = await base44.asServiceRole.entities.User.filter({ email: userEmail });
            const user = users.length > 0 ? users[0] : null;
            const userName = user?.full_name || userEmail;

            // Build email
            let body = template.body
                .replaceAll('{{user_name}}', userName)
                .replaceAll('{{city}}', event.city)
                .replaceAll('{{url}}', 'https://waldo.community/Location');

            let subject = template.subject
                .replaceAll('{{user_name}}', userName)
                .replaceAll('{{city}}', event.city);

            await base44.asServiceRole.functions.invoke('sendEmailResend', {
                to: userEmail,
                subject: subject,
                html: body,
                from_name: "Waldo"
            });

            await base44.asServiceRole.entities.LocationEvent.update(event.id, { reminder_sent: true });
            sentCount++;
            console.log(`Reminder sent to ${userEmail} for location in ${event.city}`);
        }

        return Response.json({ success: true, remindersSent: sentCount });

    } catch (error) {
        console.error('checkEndingTrips error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
}, { internal: true });
