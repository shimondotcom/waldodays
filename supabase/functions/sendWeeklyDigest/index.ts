import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';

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

                // 4. Construct Email
                let emailBody = `
                    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2>Weekly Location Summary</h2>
                        <p>Here's where your connections are located this week:</p>
                        <ul style="list-style: none; padding: 0;">
                `;

                relevantEvents.forEach(ev => {
                    const name = connectionNames[ev.created_by] || ev.created_by;
                    const start = new Date(ev.start_date).toLocaleDateString();
                    const end = new Date(ev.end_date).toLocaleDateString();
                    emailBody += `
                        <li style="margin-bottom: 15px; border-bottom: 1px solid #eee; padding-bottom: 10px;">
                            <strong>${name}</strong> is in <strong>${ev.city}, ${ev.country}</strong>
                            <br/>
                            <span style="font-size: 12px; color: #666;">${start} - ${end}</span>
                        </li>
                    `;
                });

                emailBody += `
                        </ul>
                        <p style="margin-top: 20px;">
                            <a href="${SITE_URL}/map" style="color: #E53935; text-decoration: none;">View more on Waldo</a>
                        </p>
                    </div>
                `;

                // 5. Send Email
                await base44.functions.invoke('sendEmailResend', {
                    to: user.email,
                    subject: `Waldo Weekly Digest`,
                    html: emailBody,
                    from_name: "Waldo"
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
