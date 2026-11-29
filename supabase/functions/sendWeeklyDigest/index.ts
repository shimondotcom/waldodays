import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { digestEmail } from '../_shared/emailTemplates.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        // 1. Find users who want weekly digests
        const weeklyUsers = await base44.asServiceRole.entities.User.filter({ notification_frequency: 'weekly' });
        console.log(`Found ${weeklyUsers.length} users for weekly digest.`);

        if (weeklyUsers.length === 0) {
            return Response.json({ message: "No users for weekly digest" });
        }

        const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        let emailsSent = 0;

        for (const user of weeklyUsers) {
            try {
                // 2. Get user's connections
                const connections = await base44.asServiceRole.entities.Connection.filter({ 
                    user_id: user.id, 
                    status: 'accepted' 
                });

                if (connections.length === 0) continue;

                const connectionEmails = connections.map(c => c.connected_user_email).filter(Boolean);
                const connectionNames = {};
                connections.forEach(c => {
                    if (c.connected_user_email) {
                        connectionNames[c.connected_user_email] = c.first_name || c.connected_user_name || c.connected_user_email;
                    }
                });

                // 3. Find updates from these connections in the last 7 days
                const recentEvents = await base44.asServiceRole.entities.LocationEvent.filter({
                    updated_date: { $gte: oneWeekAgo }
                });

                const relevantEvents = recentEvents.filter(ev => 
                    connectionEmails.includes(ev.created_by) &&
                    ev.visibility !== 'private'
                );

                if (relevantEvents.length === 0) continue;

                // 4. Build and send the email, newest trips first
                relevantEvents.sort((x, y) => String(y.start_date || '').localeCompare(String(x.start_date || '')));
                const { subject, html, preheader } = digestEmail({
                    period: 'weekly',
                    recipientName: user.display_name || user.full_name,
                    siteUrl: SITE_URL,
                    items: relevantEvents.map(ev => ({
                        name: connectionNames[ev.created_by] || ev.created_by,
                        city: ev.city,
                        country: ev.country,
                        start_date: ev.start_date,
                        end_date: ev.end_date,
                    })),
                });

                await sendEmail(user.email, subject, html, 'Waldo', {
                    preheader,
                    reason: "You're getting this because you chose a weekly summary in your Waldo profile.",
                });
                emailsSent++;

            } catch (err) {
                console.error(`Error processing weekly digest for ${user.email}:`, err);
            }
        }

        return Response.json({ 
            success: true, 
            usersProcessed: weeklyUsers.length, 
            emailsSent 
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
}, { internal: true });
