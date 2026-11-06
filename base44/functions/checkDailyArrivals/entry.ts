import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

function wrapWithTemplate(html) {
    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f9f9f9;font-family:sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9f9f9;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #f3f4f6;text-align:center;">
              <a href="https://www.waldo.community/" target="_blank"><img src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" alt="Waldo" style="height:48px;" /></a>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${html}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #f3f4f6;text-align:center;color:#9ca3af;font-size:12px;line-height:1.8;">
              <a href="https://www.waldo.community/" style="color:#9ca3af;text-decoration:underline;font-weight:500;">www.waldo.community</a><br/>
              © ${new Date().getFullYear()} The Waldo Community Company<br/>
              401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103<br/>
              <a href="https://x.com/waldocommunity" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#9ca3af" style="vertical-align:middle;">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendEmailResend(to, subject, html, fromName) {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) {
        throw new Error("RESEND_API_KEY is not set");
    }

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: `${fromName || 'Waldo'} <noreply@waldo.community>`,
            to: [to],
            subject: subject,
            html: wrapWithTemplate(html)
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Resend API error: ${errorText}`);
    }

    return await response.json();
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        const today = new Date().toISOString().split('T')[0];
        console.log(`[checkDailyArrivals] Running for date: ${today}`);

        const pendingEvents = await base44.asServiceRole.entities.LocationEvent.filter({ notification_sent: false });
        
        if (!pendingEvents || pendingEvents.length === 0) {
            return Response.json({ message: "No pending events found" });
        }

        console.log(`[checkDailyArrivals] Found ${pendingEvents.length} pending events`);

        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

        // An arrival notification belongs to the day the stay starts. Older unsent
        // events must never fire later, otherwise a backlog sends several emails
        // in a single run.
        const arrivingNow = pendingEvents.filter(ev => {
            if (ev.start_date !== today && ev.start_date !== yesterday) return false;
            if (ev.end_date && ev.end_date < today) return false;
            if (ev.visibility === 'private') return false;
            return true;
        });

        // One arrival email per person per run: keep only their current stay.
        const currentStayByOwner = new Map();
        for (const ev of arrivingNow) {
            const previous = currentStayByOwner.get(ev.created_by);
            const key = `${ev.start_date}|${ev.created_date || ''}`;
            const previousKey = previous ? `${previous.start_date}|${previous.created_date || ''}` : '';
            if (!previous || key > previousKey) currentStayByOwner.set(ev.created_by, ev);
        }
        const activeToday = [...currentStayByOwner.values()];

        console.log(`[checkDailyArrivals] ${activeToday.length} events active today`);

        const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'location_update_email' });
        const emailTemplate = templates.length > 0 ? templates[0] : null;

        if (!emailTemplate) {
            return Response.json({ error: "No email template found" });
        }

        let sentCount = 0;
        let skippedCount = 0;
        const results = [];

        for (const event of activeToday) {
            const eventResult = {
                eventId: event.id,
                city: event.city,
                created_by: event.created_by,
                status: 'processing'
            };

            try {
                const owners = await base44.asServiceRole.entities.User.filter({ email: event.created_by });
                if (owners.length === 0) {
                    eventResult.status = 'skipped_no_owner';
                    skippedCount++;
                    results.push(eventResult);
                    continue;
                }
                const owner = owners[0];
                eventResult.owner = owner.email;

                const connections = await base44.asServiceRole.entities.Connection.filter({ user_id: owner.id });
                if (connections.length === 0) {
                    eventResult.status = 'skipped_no_connections';
                    skippedCount++;
                    results.push(eventResult);
                    continue;
                }
                eventResult.totalConnections = connections.length;

                const start = new Date(event.start_date);
                const end = event.end_date ? new Date(event.end_date) : new Date('2099-12-31');
                const nights = Math.round(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                const duration = nights <= 0 ? '1 day' : nights === 1 ? '1 night' : nights + ' nights';
                const dateRange = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + 
                    ' - ' + end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

                const profileUrl = owner.username 
                    ? 'https://waldo.community/u/' + owner.username 
                    : 'https://waldo.community';
                
                const userName = owner.full_name || owner.email;
                const primaryImage = (event.images && event.images.length > 0) ? event.images[0] : (event.image_url || '');

                // CRITICAL: Mark as sent BEFORE sending any emails to prevent duplicates
                // from overlapping invocations (race condition protection)
                await base44.asServiceRole.entities.LocationEvent.update(event.id, { 
                    notification_sent: true,
                    notification_date: today
                });

                let notifiedCount = 0;
                const skippedReasons = [];

                for (const connection of connections) {
                    const recipientEmail = connection.connected_user_email;
                    if (!recipientEmail) {
                        skippedReasons.push('no_email');
                        continue;
                    }

                    // Check if the connected user prefers digest over instant
                    let shouldSend = true;
                    let skipReason = '';
                    
                    if (connection.connected_user_id) {
                        try {
                            const connectedUsers = await base44.asServiceRole.entities.User.filter({ id: connection.connected_user_id });
                            if (connectedUsers.length > 0 && connectedUsers[0].notification_frequency 
                                && connectedUsers[0].notification_frequency !== 'instant') {
                                shouldSend = false;
                                skipReason = 'prefers_' + connectedUsers[0].notification_frequency;
                            }
                        } catch (e) {
                            // If can't check preference, default to sending
                        }
                    }

                    if (!shouldSend) {
                        skippedReasons.push(skipReason);
                        continue;
                    }

                    const recipientName = connection.first_name || connection.connected_user_name || 'Friend';

                    let token = connection.unsubscribe_token;
                    if (!token) {
                        token = crypto.randomUUID();
                        await base44.asServiceRole.entities.Connection.update(connection.id, { unsubscribe_token: token });
                    }

                    const unsubscribeUrl = 'https://waldo.app/Unsubscribe?token=' + token;

                    // Build email from template
                    let body = emailTemplate.body;
                    body = body.split('{{recipient_name}}').join(recipientName);
                    body = body.split('{{user_name}}').join(userName);
                    body = body.split('{{city}}').join(event.city || '');
                    body = body.split('{{country}}').join(event.country || '');
                    body = body.split('{{url}}').join(profileUrl);
                    body = body.split('{{unsubscribe_url}}').join(unsubscribeUrl);
                    body = body.split('{{duration}}').join(duration);
                    body = body.split('{{date_range}}').join(dateRange);
                    body = body.split('{{image_url}}').join(primaryImage);

                    let subject = emailTemplate.subject;
                    subject = subject.split('{{user_name}}').join(userName);
                    subject = subject.split('{{city}}').join(event.city || '');

                    try {
                        await sendEmailResend(recipientEmail, subject, body, 'Waldo');
                        notifiedCount++;
                        sentCount++;
                        console.log(`[checkDailyArrivals] Sent to ${recipientEmail}`);
                        // Small delay to avoid hitting Resend rate limits
                        await new Promise(resolve => setTimeout(resolve, 250));
                    } catch (emailErr) {
                        console.error(`[checkDailyArrivals] FAILED to send to ${recipientEmail}:`, emailErr.message);
                        skippedReasons.push('email_failed:' + emailErr.message.substring(0, 50));
                    }
                }

                eventResult.status = 'notified';
                eventResult.notifiedCount = notifiedCount;
                eventResult.skippedReasons = skippedReasons;
                results.push(eventResult);

            } catch (err) {
                console.error(`Error processing event ${event.id}:`, err.message, err.stack);
                eventResult.status = 'error';
                eventResult.error = err.message;
                results.push(eventResult);
            }
        }

        return Response.json({ 
            success: true, 
            date: today,
            totalPending: pendingEvents.length,
            activeToday: activeToday.length,
            emailsSent: sentCount,
            skippedCount,
            results
        });

    } catch (error) {
        console.error("[checkDailyArrivals] Fatal error:", error.message);
        return Response.json({ error: error.message }, { status: 500 });
    }
});