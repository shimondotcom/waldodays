import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // 1. Find trips ending today for the current user
        // We are looking for events where end_date is today or earlier (if we missed it), 
        // but let's stick to "ending today" to avoid spamming old trips.
        // Also check reminder_sent is false.
        const endingTrips = await base44.entities.LocationEvent.filter({ 
            created_by: user.email,
            end_date: today,
            reminder_sent: false
        });

        if (!endingTrips || endingTrips.length === 0) {
            return Response.json({ message: "No trips ending today" });
        }

        // 2. Get the email template
        const templates = await base44.entities.EmailTemplate.filter({ name: 'next_location_reminder' });
        const template = templates.length > 0 ? templates[0] : null;

        if (!template) {
             return Response.json({ error: "Template not found" }, { status: 500 });
        }

        let sentCount = 0;

        for (const trip of endingTrips) {
            // 3. Check if there is a FUTURE trip (start_date > today)
            // We filter for events by this user that start AFTER today
            const futureTrips = await base44.entities.LocationEvent.filter({
                created_by: user.email,
                start_date: { $gt: today }
            });

            // If we found future trips, the user has already updated their next location.
            // So we DON'T send the reminder.
            // We might still want to mark reminder_sent=true to avoid re-checking? 
            // Or just leave it, and tomorrow it won't match "end_date: today".
            // Let's mark it true so we don't process it again if the function runs multiple times today.
            if (futureTrips && futureTrips.length > 0) {
                 await base44.entities.LocationEvent.update(trip.id, { reminder_sent: true });
                 continue;
            }

            // 4. Send Reminder Email
            let body = template.body;
            body = body.replaceAll('{{user_name}}', user.full_name || user.email);
            body = body.replaceAll('{{city}}', trip.city);
            body = body.replaceAll('{{url}}', `https://waldo.app/Location`); // Direct to location management page

            let subject = template.subject;
            subject = subject.replaceAll('{{user_name}}', user.full_name || user.email);

            await base44.integrations.Core.SendEmail({
                to: user.email,
                subject: subject,
                body: body,
                from_name: "Waldo"
            });

            // 5. Mark as sent
            await base44.entities.LocationEvent.update(trip.id, { reminder_sent: true });
            sentCount++;
        }

        return Response.json({ success: true, remindersSent: sentCount });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});