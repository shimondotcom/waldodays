// Email sending through Resend (was the Base44 function sendEmailResend plus
// Base44's built-in Core.SendEmail). The design lives in emailLayout.js and
// the wording in emailTemplates.js.
import { fillTemplate, htmlToText, renderLayout } from './emailLayout.js';
import { DEFAULT_TEMPLATES, emailTemplates } from './emailTemplates.js';
import { ENGLISH } from './translate.js';

export const SITE_URL = (Deno.env.get('SITE_URL') || 'https://waldodays.com').replace(/\/$/, '');
export const LOGO_URL = `${SITE_URL}/waldo-logo.png`;
const FROM_ADDRESS = Deno.env.get('EMAIL_FROM_ADDRESS') || 'notifications@waldodays.com';

export { escapeHtml, fillTemplate } from './emailLayout.js';

/** Wraps body HTML in the standard Waldo layout. See renderLayout for options. */
export function wrapWithTemplate(html, opts = {}) {
    return renderLayout(html, { siteUrl: SITE_URL, logoUrl: LOGO_URL, ...opts });
}

/**
 * Loads an editable template (table email_templates) and fills it in, falling
 * back to the built-in copy in emailTemplates.js when the row is missing.
 * Admins edit the English; with a `translator` for another language, the
 * translated built-in copy is used.
 * `entities` is base44.asServiceRole.entities (or a user client allowed to read templates).
 */
export async function renderStoredTemplate(entities, name, vars, translator) {
    let template = null;
    if (translator && translator.language !== ENGLISH) {
        template = emailTemplates(translator)[name];
    } else try {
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
 *  - oneClickUrl: with unsubscribeUrl, a POST endpoint for one-click unsubscribe
 *    (List-Unsubscribe-Post, RFC 8058).
 *  - reason: a line in the footer saying why the recipient got this.
 *  - replyTo: reply-to address.
 * @param {string} to
 * @param {string} subject
 * @param {string} html
 * @param {string} [fromName]
 * @param {{wrap?: boolean, preheader?: string, unsubscribeUrl?: string, oneClickUrl?: string, reason?: string, replyTo?: string}} [options]
 */
/**
 * Adds utm_source=email, utm_medium=email and utm_campaign=<campaign> to every
 * link to this site, so Vercel Web Analytics can show which emails bring
 * people in. Leaves unsubscribe links and links that already carry utm_ alone.
 */
export function tagLinks(html, campaign) {
    if (!campaign) return html;
    const site = new URL(SITE_URL);
    const bare = site.hostname.replace(/^www\./, '');
    return String(html).replace(/href="([^"]+)"/g, (match, raw) => {
        const href = raw.replace(/&amp;/g, '&');
        let url;
        try { url = new URL(href); } catch { return match; }
        if (url.hostname.replace(/^www\./, '') !== bare) return match;
        if (/unsubscribe/i.test(url.pathname) || [...url.searchParams.keys()].some((k) => k.startsWith('utm_'))) return match;
        url.searchParams.set('utm_source', 'email');
        url.searchParams.set('utm_medium', 'email');
        url.searchParams.set('utm_campaign', campaign);
        return `href="${url.toString().replace(/&/g, '&amp;')}"`;
    });
}

function buildPayload(to, subject, html, fromName, { wrap = true, preheader, unsubscribeUrl, oneClickUrl, reason, replyTo, campaign, translator } = {}) {
    const fullHtml = tagLinks(wrap ? wrapWithTemplate(html, { preheader, unsubscribeUrl, reason, translator }) : html, campaign);
    const payload = {
        from: `${String(fromName || 'Waldo').replace(/[<>"\r\n]/g, '')} <${FROM_ADDRESS}>`,
        to: [to],
        subject: String(subject).replace(/[\r\n]+/g, ' '),
        html: fullHtml,
        text: htmlToText(fullHtml),
    };
    if (unsubscribeUrl) {
        payload.headers = {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
        };
        // RFC 8058 one-click: the mail app POSTs to oneClickUrl and the
        // person is unsubscribed without opening a page (Gmail, Yahoo, Apple Mail).
        if (oneClickUrl) {
            payload.headers['List-Unsubscribe'] = `<${oneClickUrl}>, <${unsubscribeUrl}>`;
            payload.headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
        }
    }
    if (replyTo) payload.reply_to = replyTo;
    return payload;
}

async function postToResend(path, body) {
    const apiKey = Deno.env.get('RESEND_API_KEY');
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
        throw new Error(`Failed to send email via Resend: ${errorText}`);
    }

    return await response.json();
}

/**
 * Sends one email.
 * Options:
 *  - wrap (default true): put the HTML inside the Waldo layout.
 *  - preheader: inbox preview text.
 *  - unsubscribeUrl: adds an unsubscribe link to the footer and the
 *    List-Unsubscribe header (the unsubscribe button in Gmail / Apple Mail).
 *  - oneClickUrl: with unsubscribeUrl, a POST endpoint for one-click unsubscribe
 *    (List-Unsubscribe-Post, RFC 8058).
 *  - reason: a line in the footer saying why the recipient got this.
 *  - replyTo: reply-to address.
 *  - translator: from emailTranslator.js, for the layout's own words.
 *  - campaign: tags links to this site with utm_campaign=<campaign> (see tagLinks).
 * @param {string} to
 * @param {string} subject
 * @param {string} html
 * @param {string} [fromName]
 * @param {{wrap?: boolean, preheader?: string, unsubscribeUrl?: string, oneClickUrl?: string, reason?: string, replyTo?: string, campaign?: string, translator?: object}} [options]
 */
export async function sendEmail(to, subject, html, fromName = 'Waldo', options = {}) {
    return await postToResend('/emails', buildPayload(to, subject, html, fromName, options));
}
