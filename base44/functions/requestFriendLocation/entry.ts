import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

function generateToken() {
    const array = new Uint8Array(24);
    crypto.getRandomValues(array);
    return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
}

async function sendEmail(to, subject, html) {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) throw new Error("RESEND_API_KEY is not set");

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            from: `Waldo <noreply@waldo.community>`,
            to: [to],
            subject,
            html
        })
    });
    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Email failed: ${err}`);
    }
    return await response.json();
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { connection_id, friend_email, friend_name } = await req.json();

        if (!connection_id || !friend_email) {
            return Response.json({ error: 'connection_id and friend_email are required' }, { status: 400 });
        }

        const token = generateToken();
        const requesterName = user.display_name || user.full_name || user.email;
        const friendFirstName = friend_name ? friend_name.split(' ')[0] : 'there';

        // Create a FriendLocation record in pending state
        const record = await base44.asServiceRole.entities.FriendLocation.create({
            connection_id,
            requester_id: user.id,
            requester_name: requesterName,
            friend_email,
            friend_name: friend_name || '',
            status: 'pending',
            request_token: token
        });

        const appBaseUrl = 'https://www.waldo.community';
        const submitUrl = `${appBaseUrl}/friend-location?token=${token}`;

        // Fetch the email template from DB
        const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'friend_location_request' });
        let subject = `Quick question from ${requesterName} 👋`;
        let htmlBody = '';

        if (templates && templates.length > 0) {
            const tpl = templates[0];
            // Replace subject variables
            subject = (tpl.subject || subject)
                .replaceAll('{{requester_name}}', requesterName)
                .replaceAll('{{friend_first_name}}', friendFirstName);

            // Replace body variables
            htmlBody = (tpl.body || '')
                .replaceAll('{{requester_name}}', requesterName)
                .replaceAll('{{friend_first_name}}', friendFirstName)
                .replaceAll('{{submit_url}}', submitUrl);
        } else {
            // Fallback inline template if DB template is missing
            htmlBody = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f3f4f6;font-family:sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
<tr><td style="background:#ffffff;padding:24px 40px;text-align:center;border-bottom:1px solid #f3f4f6;">
  <a href="https://www.waldo.community/" target="_blank"><img src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" alt="Waldo" height="44" /></a>
</td></tr>
<tr><td style="padding:36px 40px;">
  <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#111827;">Hey ${friendFirstName}, where in the world are you? 🌍</h1>
  <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px;">${requesterName} would love to know your current city.</p>
  <table width="100%"><tr><td align="center" style="padding-bottom:32px;">
    <a href="${submitUrl}" style="background:#E53935;color:#fff;font-size:16px;font-weight:700;padding:14px 40px;border-radius:10px;text-decoration:none;display:inline-block;">Share My City →</a>
  </td></tr></table>
  <p style="color:#9ca3af;font-size:13px;text-align:center;margin:0;">Don't want to share? Simply ignore this email.</p>
</td></tr>
</table></td></tr></table></body></html>`;
        }

        await sendEmail(friend_email, subject, htmlBody);

        console.log(`Location request sent to ${friend_email}, record id: ${record.id}`);
        return Response.json({ success: true, record_id: record.id });

    } catch (error) {
        console.error('requestFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});