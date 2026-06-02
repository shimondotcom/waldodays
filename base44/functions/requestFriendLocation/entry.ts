import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

function generateToken() {
    const array = new Uint8Array(24);
    crypto.getRandomValues(array);
    return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
}

async function sendEmail(to, subject, html) {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) throw new Error("RESEND_API_KEY is not set");

    const wrappedHtml = `<!DOCTYPE html>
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
          <tr><td style="padding:32px;">${html}</td></tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #f3f4f6;text-align:center;color:#9ca3af;font-size:12px;line-height:1.8;">
              <a href="https://www.waldo.community/" style="color:#9ca3af;text-decoration:underline;">www.waldo.community</a><br/>
              © ${new Date().getFullYear()} The Waldo Community Company
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            from: `Waldo <noreply@waldo.community>`,
            to: [to],
            subject,
            html: wrappedHtml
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

        const friendFirstName = friend_name ? friend_name.split(' ')[0] : 'there';

        const emailHtml = `
<h2 style="font-size:22px;font-weight:700;color:#111827;margin:0 0 16px 0;">Hey ${friendFirstName}, where in the world are you? 📍</h2>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 16px 0;">
  <strong>${requesterName}</strong> uses <strong>Waldo</strong> to stay in touch with the people they care about and keep a sense of where their friends are in the world.
</p>
<p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px 0;">
  They're asking if you'd be willing to share your current city — just once, for a short period of time.
</p>

<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:20px;margin:0 0 24px 0;">
  <p style="margin:0 0 8px 0;font-weight:600;color:#111827;font-size:14px;">🔒 Your privacy is protected</p>
  <ul style="margin:0;padding-left:20px;color:#6b7280;font-size:14px;line-height:1.8;">
    <li>We only capture your <strong>city</strong> — not your precise address or GPS coordinates</li>
    <li>No persistent tracking — this is a <strong>one-time share</strong></li>
    <li>You choose how long to share (3, 7, or 30 days)</li>
    <li>You can use your device's location or enter your city manually</li>
  </ul>
</div>

<div style="text-align:center;margin:32px 0;">
  <a href="${submitUrl}" style="display:inline-block;background:#E53935;color:#ffffff;font-size:16px;font-weight:600;padding:14px 36px;border-radius:8px;text-decoration:none;">
    Share My Location with ${requesterName} →
  </a>
</div>

<p style="color:#9ca3af;font-size:13px;text-align:center;margin:0;">
  Don't want to share? Simply ignore this email — no action needed.
</p>`;

        await sendEmail(friend_email, `${requesterName} wants to know where you are 📍`, emailHtml);

        console.log(`Location request sent to ${friend_email}, record id: ${record.id}`);
        return Response.json({ success: true, record_id: record.id });

    } catch (error) {
        console.error('requestFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});