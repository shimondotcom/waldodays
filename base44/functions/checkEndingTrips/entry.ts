import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        // Calculate date 1 day from now (tomorrow)
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowStr = tomorrow.toISOString().split('T')[0];

        // Find ALL locations ending tomorrow that haven't had a reminder sent
        const upcomingTrips = await base44.asServiceRole.entities.LocationEvent.filter({
            end_date: tomorrowStr,
            reminder_pre_sent: false
        });

        if (!upcomingTrips || upcomingTrips.length === 0) {
            return Response.json({ message: "No locations ending tomorrow", remindersSent: 0 });
        }

        // Get the email template
        const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'next_location_reminder' });
        const template = templates.length > 0 ? templates[0] : null;

        if (!template) {
            return Response.json({ error: "Email template 'next_location_reminder' not found" }, { status: 500 });
        }

        let sentCount = 0;

        for (const trip of upcomingTrips) {
            const userEmail = trip.created_by;

            // Check if user already has a future trip planned
            const futureTrips = await base44.asServiceRole.entities.LocationEvent.filter({
                created_by: userEmail,
                start_date: { $gt: todayStr }
            });

            if (futureTrips && futureTrips.length > 0) {
                // User already has next location set — just mark as sent, skip email
                await base44.asServiceRole.entities.LocationEvent.update(trip.id, { reminder_pre_sent: true });
                continue;
            }

            // Get user info
            const users = await base44.asServiceRole.entities.User.filter({ email: userEmail });
            const user = users.length > 0 ? users[0] : null;
            const userName = user?.full_name || userEmail;

            // Build email
            let body = template.body;
            body = body.replaceAll('{{user_name}}', userName);
            body = body.replaceAll('{{city}}', trip.city);
            body = body.replaceAll('{{url}}', 'https://waldo.community/Location');

            let subject = template.subject;
            subject = subject.replaceAll('{{user_name}}', userName);
            subject = subject.replaceAll('{{city}}', trip.city);

            await base44.asServiceRole.functions.invoke('sendEmailResend', {
                to: userEmail,
                subject: subject,
                html: body,
                from_name: "Waldo"
            });

            await base44.asServiceRole.entities.LocationEvent.update(trip.id, { reminder_pre_sent: true });
            sentCount++;
        }

        return Response.json({ success: true, remindersSent: sentCount });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});