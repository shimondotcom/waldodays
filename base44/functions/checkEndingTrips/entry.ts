import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        
        // Calculate date 3 days from now
        const threeDaysFromNow = new Date(today);
        threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
        const threeDaysStr = threeDaysFromNow.toISOString().split('T')[0];

        // 1. Find trips ending in exactly 3 days for the current user
        // Check reminder_pre_sent is false
        const upcomingTrips = await base44.entities.LocationEvent.filter({ 
            created_by: user.email,
            end_date: threeDaysStr,
            reminder_pre_sent: false
        });

        if (!upcomingTrips || upcomingTrips.length === 0) {
            return Response.json({ message: "No trips ending in 3 days" });
        }

        // 2. Get the email template
        const templates = await base44.entities.EmailTemplate.filter({ name: 'next_location_reminder' });
        const template = templates.length > 0 ? templates[0] : null;

        if (!template) {
             return Response.json({ error: "Template not found" }, { status: 500 });
        }

        let sentCount = 0;

        for (const trip of upcomingTrips) {
            // 3. Check if there is a FUTURE trip (start_date > today)
            // We filter for events by this user that start AFTER today
            const futureTrips = await base44.entities.LocationEvent.filter({
                created_by: user.email,
                start_date: { $gt: todayStr }
            });

            // If we found future trips, the user has already updated their next location.
            // So we DON'T send the reminder.
            if (futureTrips && futureTrips.length > 0) {
                 await base44.entities.LocationEvent.update(trip.id, { reminder_pre_sent: true });
                 continue;
            }

            // 4. Send Reminder Email
            let body = template.body;
            body = body.replaceAll('{{user_name}}', user.full_name || user.email);
            body = body.replaceAll('{{city}}', trip.city);
            body = body.replaceAll('{{url}}', `https://waldo.app/Location`);

            let subject = template.subject;
            subject = subject.replaceAll('{{user_name}}', user.full_name || user.email);

            await base44.integrations.Core.SendEmail({
                to: user.email,
                subject: subject,
                body: body,
                from_name: "Waldo"
            });

            // 5. Mark as sent
            await base44.entities.LocationEvent.update(trip.id, { reminder_pre_sent: true });
            sentCount++;
        }

        return Response.json({ success: true, remindersSent: sentCount });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});