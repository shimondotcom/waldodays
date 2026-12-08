// Email sending through Resend (was the Base44 function sendEmailResend plus
// Base44's built-in Core.SendEmail). The design lives in emailLayout.js and
// the wording in emailTemplates.js.
import { fillTemplate, htmlToText, renderLayout } from './emailLayout.js';
import { DEFAULT_TEMPLATES } from './emailTemplates.js';

export const SITE_URL = (Deno.env.get('SITE_URL') || 'https://waldo.community').replace(/\/$/, '');
export const LOGO_URL = `${SITE_URL}/waldo-logo.png`;
const FROM_ADDRESS = Deno.env.get('EMAIL_FROM_ADDRESS') || 'notifications@waldo.community';

export { escapeHtml, fillTemplate } from './emailLayout.js';

/** Wraps body HTML in the standard Waldo layout. See renderLayout for options. */
export function wrapWithTemplate(html, opts = {}) {
    return renderLayout(html, { siteUrl: SITE_URL, logoUrl: LOGO_URL, ...opts });
}

/**
 * Loads an editable template (table email_templates) and fills it in, falling
 * back to the built-in copy in emailTemplates.js when the row is missing.
 * `entities` is base44.asServiceRole.entities (or a user client allowed to read templates).
 */
export async function renderStoredTemplate(entities, name, vars) {
    let template = null;
    try {
        const rows = await entities.EmailTemplate.filter({ name });
        template = rows.length > 0 ? rows[0] : null;
    } catch (e) {
        console.error(`Could not load email template ${name}:`, e.message);
    }
    const source = template?.body ? template : DEFAULT_TEMPLATES[name];
    if (!source) throw new Error(`Unknown email template ${name}`);
    return {
        subject: fillTemplate(source.subject, vars, { escape: false }).replace(/[\r\n]+/g, ' ').trim(),
        html: fillTemplate(source.body, vars),
    };
}

/**
 * Sends one email.
 * Options:
 *  - wrap (default true): put the HTML inside the Waldo layout.
 *  - preheader: inbox preview text.
 *  - unsubscribeUrl: adds an unsubscribe link to the footer and the
 *    List-Unsubscribe header (the unsubscribe button in Gmail / Apple Mail).
 *  - reason: a line in the footer saying why the recipient got this.
 *  - replyTo: reply-to address.
 * @param {string} to
 * @param {string} subject
 * @param {string} html
 * @param {string} [fromName]
 * @param {{wrap?: boolean, preheader?: string, unsubscribeUrl?: string, reason?: string, replyTo?: string}} [options]
 */
/**
 * Adds utm_source=email, utm_medium=email and utm_campaign=<campaign> to every
 * link to this site, so Vercel Web Analytics can show which emails bring
 * people in. Leaves unsubscribe links and links that already carry utm_ alone.
 */
export function tagLinks(html, campaign, extraHosts = []) {
    if (!campaign) return html;
    const bare = (host) => String(host).replace(/^www\./, '');
    const hosts = new Set([bare(new URL(SITE_URL).hostname), ...extraHosts.map(bare)]);
    return String(html).replace(/href="([^"]+)"/g, (match, raw) => {
        const href = raw.replace(/&amp;/g, '&');
        let url;
        try { url = new URL(href); } catch { return match; }
        if (!hosts.has(bare(url.hostname))) return match;
        if (/unsubscribe/i.test(url.pathname) || [...url.searchParams.keys()].some((k) => k.startsWith('utm_'))) return match;
        url.searchParams.set('utm_source', 'email');
        url.searchParams.set('utm_medium', 'email');
        url.searchParams.set('utm_campaign', campaign);
        return `href="${url.toString().replace(/&/g, '&amp;')}"`;
    });
}

function buildPayload(to, subject, html, fromName, { wrap = true, preheader, unsubscribeUrl, reason, replyTo, campaign, fromAddress, brand, linkBase } = {}) {
    const extraHosts = [];
    try { if (linkBase) extraHosts.push(new URL(linkBase).hostname); } catch { /* ignore */ }
    const fullHtml = tagLinks(wrap ? wrapWithTemplate(html, { preheader, unsubscribeUrl, reason, brand }) : html, campaign, extraHosts);
    // fromAddress: a Waldo Pro sender's own verified domain (_shared/customDomains.ts).
    const address = /^[^\s@<>"]+@[^\s@<>"]+$/.test(String(fromAddress || '')) ? fromAddress : FROM_ADDRESS;
    const payload = {
        from: `${String(fromName || 'Waldo').replace(/[<>"\r\n]/g, '')} <${address}>`,
        to: [to],
        subject: String(subject).replace(/[\r\n]+/g, ' '),
        html: fullHtml,
        text: htmlToText(fullHtml),
    };
    if (unsubscribeUrl) {
        payload.headers = {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
        };
    }
    if (replyTo) payload.reply_to = replyTo;
    return payload;
}

// A Waldo Pro member's own domain is sent with RESEND_DOMAINS_API_KEY (full access):
// the everyday RESEND_API_KEY may only send from Waldo's own domain.
function isCustomFrom(payload) {
    const m = /<([^>]+)>\s*$/.exec(String(payload?.from || ''));
    return !!m && m[1].toLowerCase() !== String(FROM_ADDRESS).toLowerCase();
}

async function postToResend(path, body, { customDomain = false } = {}) {
    const apiKey = (customDomain && Deno.env.get('RESEND_DOMAINS_API_KEY')) || Deno.env.get('RESEND_API_KEY');
    if (!apiKey) {
        throw new Error('RESEND_API_KEY is not set');
    }
    const response = await fetch(`https://api.resend.com${path}`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errorText = await response.text();
        const err = new Error(`Failed to send email via Resend: ${errorText}`);
        err.status = response.status;
        throw err;
    }

    return await response.json();
}

// Resend refused the member's own domain (key or domain problem): the email
// still goes out, from Waldo's address as "<name> via Waldo".
function waldoFallback(fromName, options) {
    const name = String(fromName || 'Waldo');
    return [/via Waldo$/i.test(name) || name === 'Waldo' ? name : `${name} via Waldo`, { ...options, fromAddress: undefined }];
}

/**
 * Sends one email.
 * Options:
 *  - wrap (default true): put the HTML inside the Waldo layout.
 *  - preheader: inbox preview text.
 *  - unsubscribeUrl: adds an unsubscribe link to the footer and the
 *    List-Unsubscribe header (the unsubscribe button in Gmail / Apple Mail).
 *  - reason: a line in the footer saying why the recipient got this.
 *  - replyTo: reply-to address.
 *  - campaign: tags links to this site with utm_campaign=<campaign> (see tagLinks).
 *  - fromAddress: send from this address instead of Waldo's (a verified custom domain).
 *  - brand: { name, url }: the sender's own header and a "Powered by Waldo" footer.
 *  - linkBase: the sender's own site (custom domain); its links are tagged too.
 * Use senderFor() / senderOptions() from customDomains.ts to fill the last three.
 * @param {string} to
 * @param {string} subject
 * @param {string} html
 * @param {string} [fromName]
 * @param {{wrap?: boolean, preheader?: string, unsubscribeUrl?: string, reason?: string, replyTo?: string, campaign?: string, fromAddress?: string, brand?: {name: string, url: string}, linkBase?: string}} [options]
 */
export async function sendEmail(to, subject, html, fromName = 'Waldo', options = {}) {
    const payload = buildPayload(to, subject, html, fromName, options);
    if (!isCustomFrom(payload)) return await postToResend('/emails', payload);
    try {
        return await postToResend('/emails', payload, { customDomain: true });
    } catch (err) {
        if (err?.status !== 401 && err?.status !== 403 && err?.status !== 422) throw err;
        console.error('[email] own-domain send refused, sending from Waldo instead:', err.message);
        const [name, opts] = waldoFallback(fromName, options);
        return await postToResend('/emails', buildPayload(to, subject, html, name, opts));
    }
}

/**
 * Sends up to 100 emails in one Resend call (newsletters).
 * @param {{to: string, subject: string, html: string, fromName?: string, options?: object}[]} messages
 */
export async function sendEmailBatch(messages) {
    if (messages.length > 100) throw new Error('Resend batches hold at most 100 emails');
    const payloads = messages.map((m) => buildPayload(m.to, m.subject, m.html, m.fromName, m.options));
    return await postToResend('/emails/batch', payloads, { customDomain: payloads.some(isCustomFrom) });
}
