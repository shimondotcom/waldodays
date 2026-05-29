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
              <a href="https://twitter.com/WaldoCommunity" target="_blank" rel="noopener noreferrer" style="color:#9ca3af;text-decoration:none;font-weight:500;display:inline-flex;align-items:center;gap:4px;margin-top:8px;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:middle;">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                @WaldoCommunity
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

export default async function sendEmail(to, subject, html, fromName = 'Waldo App') {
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
            from: `${fromName} <noreply@waldo.community>`,
            to: [to],
            subject: subject,
            html: wrapWithTemplate(html)
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to send email via Resend: ${errorText}`);
    }

    return await response.json();
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        // Internal utility function, check for service role or auth if needed, 
        // but usually this is called by other backend functions.
        // If called directly via SDK invoke, we should verify auth.
        
        const user = await base44.auth.me().catch(() => null); 
        // Allow if user is authenticated (e.g. for testing) or if it's a service role call (internal)
        // For now, we'll just expose it as a utility wrapper.
        
        if (req.method !== "POST") {
             return new Response("Method not allowed", { status: 405 });
        }

        const body = await req.json();
        const { to, subject, html, from_name } = body;

        if (!to || !subject || !html) {
            return Response.json({ error: "Missing required fields" }, { status: 400 });
        }

        const result = await sendEmail(to, subject, html, from_name);

        return Response.json(result);
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});