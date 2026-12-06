import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { renderStoredTemplate, sendEmail, SITE_URL } from '../_shared/email.js';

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

        let sentCount = 0;

        for (const event of expiringToday) {
            const userEmail = event.created_by;

            // Trips from Google Calendar end when the calendar says so; the next
            // one arrives from the calendar too, so there's nothing to ask.
            if (event.source === 'google_calendar') {
                await base44.asServiceRole.entities.LocationEvent.update(event.id, { reminder_sent: true });
                continue;
            }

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
            const userName = user?.display_name || user?.full_name || userEmail;

            const { subject, html } = await renderStoredTemplate(base44.asServiceRole.entities, 'location_expiry_reminder', {
                user_name: userName,
                first_name: String(user?.display_name || user?.full_name || '').trim().split(/\s+/)[0] || 'traveller',
                city: event.city || '',
                url: `${SITE_URL}/Location`,
            });

            await sendEmail(userEmail, subject, html, 'Waldo', {
                preheader: 'Add your next stop so your people know where you are.',
                reason: "You're getting this because you have a Waldo account.",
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
