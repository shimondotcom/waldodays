// Email sending through Resend (was the Base44 function sendEmailResend plus
// Base44's built-in Core.SendEmail).
export const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.waldo.community').replace(/\/$/, '');
export const LOGO_URL = `${SITE_URL}/waldo-logo.png`;
const FROM_ADDRESS = Deno.env.get('EMAIL_FROM_ADDRESS') || 'notifications@waldo.community';

export function wrapWithTemplate(html) {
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
              <a href="https://www.waldo.community/" target="_blank"><img src="${LOGO_URL}" alt="Waldo" style="height:48px;" /></a>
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


/**
 * Sends one email. `wrap` puts the HTML inside the standard Waldo layout
 * (logo, footer), which is what the old sendEmailResend function always did.
 */
export async function sendEmail(to, subject, html, fromName = 'Waldo App', { wrap = true } = {}) {
    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) {
        throw new Error('RESEND_API_KEY is not set');
    }

    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            from: `${String(fromName || 'Waldo').replace(/[<>"\r\n]/g, '')} <${FROM_ADDRESS}>`,
            to: [to],
            subject: subject,
            html: wrap ? wrapWithTemplate(html) : html
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to send email via Resend: ${errorText}`);
    }

    return await response.json();
}
