import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        // This function is intended to be called by a scheduler.
        // We'll use service role for all operations.

        // 1. Find users who want daily digests
        const dailyUsers = await base44.asServiceRole.entities.User.filter({ notification_frequency: 'daily' });
        console.log(`Found ${dailyUsers.length} users for daily digest.`);

        if (dailyUsers.length === 0) {
            return Response.json({ message: "No users for daily digest" });
        }

        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        let emailsSent = 0;

        for (const user of dailyUsers) {
            try {
                // 2. Get user's connections
                const connections = await base44.asServiceRole.entities.Connection.filter({ 
                    user_id: user.id, 
                    status: 'accepted' 
                });

                if (connections.length === 0) continue;

                const connectionEmails = connections.map(c => c.connected_user_email).filter(Boolean);
                const connectionNames = {}; // Map email -> name
                connections.forEach(c => {
                    if (c.connected_user_email) {
                        connectionNames[c.connected_user_email] = c.first_name || c.connected_user_name || c.connected_user_email;
                    }
                });

                // 3. Find updates from these connections in the last 24h
                // Note: filtering by list of emails might be hard if list is huge.
                // Better to fetch recent events and filter in memory if volume is low, or iterate.
                // Given typical network size, fetching recent global events and filtering is okay,
                // OR fetch per connection (slow).
                // Let's try fetching recent events globally (limited to last 24h) then filtering.
                // Wait, we can't query "updated_date > oneDayAgo" easily with exact syntax if not supported.
                // Assuming filter supports basic equality or we fetch list sorted by date.
                
                // Let's fetch recent events (e.g. last 100-500 modified globally) and filter.
                // Or better: iterate connections? No, too many queries.
                // Let's use the list endpoint sorted by updated_date and stop when we hit old dates.
                // Note: This is a heavy operation if scaling. Ideally we'd have a query "updated_date" > X.
                // Base44 filter documentation example: {age: {$gte: 18}}.
                
                const recentEvents = await base44.asServiceRole.entities.LocationEvent.filter({
                    updated_date: { $gte: oneDayAgo }
                });

                // Filter events belonging to connections
                const relevantEvents = recentEvents.filter(ev => 
                    connectionEmails.includes(ev.created_by) &&
                    ev.visibility !== 'private'
                );

                if (relevantEvents.length === 0) continue;

                // 4. Construct Email
                let emailBody = `
                    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2>Daily Location Updates</h2>
                        <p>Here's where your connections are in the last 24 hours:</p>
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
                    subject: `Daily Location Updates - ${relevantEvents.length} new updates`,
                    html: emailBody,
                    from_name: "Waldo Daily Digest"
                });
                emailsSent++;

            } catch (err) {
                console.error(`Error processing daily digest for ${user.email}:`, err);
            }
        }

        return Response.json({ 
            success: true, 
            usersProcessed: dailyUsers.length, 
            emailsSent 
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
}, { internal: true });
