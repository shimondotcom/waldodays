// Waldo's email design: the outer layout plus small building blocks for the
// body. Pure JavaScript with no Deno or browser APIs, so the edge functions,
// the admin template preview (src/components/admin/EmailTemplateViewer.jsx)
// and scripts/email-templates-sql.mjs all render exactly the same markup.
//
// Email clients ignore most CSS, so everything is inline styles and tables,
// headings use Georgia (the closest web-safe match to the site's serif) and
// there are no SVGs or web fonts.

export const COLORS = {
  paper: '#F7F4EF',
  surface: '#FFFFFF',
  ink: '#1C1917',
  body: '#44403C',
  muted: '#78716C',
  faint: '#A8A29E',
  line: '#E7E5E4',
  brand: '#E0243A',
};

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";

import { resolveStyle } from './brandStyle.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for use in HTML content or a quoted attribute. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

/**
 * Fills an email template.
 *  - `{{name}}` is replaced with the value, HTML-escaped unless `escape: false`
 *    (subjects are plain text, so they are filled unescaped).
 *  - `{{#name}}...{{/name}}` keeps its contents only when `name` has a value,
 *    e.g. an optional photo.
 * Unknown placeholders are left alone so a typo stays visible in the preview.
 */
export function fillTemplate(template, vars, { escape = true } = {}) {
  let out = String(template ?? '');
  out = out.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, key, inner) => (vars[key] ? inner : ''));
  return out.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
    if (!(key in vars)) return match;
    return escape ? escapeHtml(vars[key]) : String(vars[key] ?? '');
  });
}

// ---------------------------------------------------------------------------
// Building blocks. Each takes trusted HTML unless the argument is named `text`.
// ---------------------------------------------------------------------------

export const eyebrow = (text) =>
  `<p style="margin:0 0 12px;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${COLORS.brand};">${text}</p>`;

export const heading = (html) =>
  `<h1 style="margin:0 0 16px;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:400;color:${COLORS.ink};">${html}</h1>`;

export const subheading = (html) =>
  `<h2 style="margin:28px 0 10px;font-family:${SANS};font-size:15px;line-height:1.4;font-weight:700;color:${COLORS.ink};">${html}</h2>`;

export const para = (html, { muted = false, size = 16, align } = {}) =>
  `<p style="margin:0 0 16px;font-family:${SANS};font-size:${size}px;line-height:1.65;color:${muted ? COLORS.muted : COLORS.body};${align ? `text-align:${align};` : ''}">${html}</p>`;

export const small = (html) =>
  `<p style="margin:16px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${COLORS.muted};">${html}</p>`;

export const divider = () =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:12px 0 28px;"><div style="height:1px;line-height:1px;font-size:1px;background:${COLORS.line};">&nbsp;</div></td></tr></table>`;

/** A pill button that also renders in Outlook (the link fills the cell). */
// variant: 'primary' (red), 'dark' (black) or 'outline' (white with a dark
// border, for a quieter second choice such as opting out). Centred by default.
export function button(href, label, { variant = 'primary', align = 'center' } = {}) {
  const outline = variant === 'outline';
  const bg = outline ? COLORS.surface : variant === 'dark' ? COLORS.ink : COLORS.brand;
  const color = outline ? COLORS.ink : '#ffffff';
  const border = outline ? `border:1.5px solid ${COLORS.ink};` : '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="${align}" style="margin:8px ${align === 'center' ? 'auto' : '0'} 24px;"><tr>
<td style="border-radius:999px;background:${bg};${border}">
<a href="${href}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${SANS};font-size:15px;font-weight:600;line-height:1;color:${color};text-decoration:none;border-radius:999px;">${label}</a>
</td></tr></table><div style="clear:both;"></div>`;
}

/** A soft panel for side notes (privacy promises, sign-up nudges...). */
export const panel = (html) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;background:${COLORS.paper};border-radius:16px;"><tr><td style="padding:20px 22px;font-family:${SANS};font-size:14px;line-height:1.65;color:${COLORS.body};">${html}</td></tr></table>`;

/** A checklist for use inside `panel`. Items are trusted HTML. */
export const checklist = (items) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0;">${items
    .map(
      (item) =>
        `<tr><td valign="top" style="padding:3px 10px 3px 0;font-family:${SANS};font-size:14px;color:${COLORS.brand};">&#10003;</td><td style="padding:3px 0;font-family:${SANS};font-size:14px;line-height:1.55;color:${COLORS.body};">${item}</td></tr>`
    )
    .join('')}</table>`;

/**
 * The "postcard" showing a place. `city`, `country`, `meta` and `label` are
 * trusted HTML (template placeholders or escaped values); `imageUrl` is
 * optional and may be a `{{image_url}}` placeholder wrapped in a section.
 */
export function placeCard({ label = 'Now in', city, country, meta, imageHtml = '' }) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 28px;border:1px solid ${COLORS.line};border-radius:18px;border-collapse:separate;overflow:hidden;">
${imageHtml}<tr><td style="padding:22px 24px;background:${COLORS.paper};border-radius:18px;">
<p style="margin:0 0 6px;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${COLORS.muted};">${label}</p>
<p style="margin:0;font-family:${SERIF};font-size:30px;line-height:1.15;color:${COLORS.ink};">${city}</p>
${country ? `<p style="margin:4px 0 0;font-family:${SANS};font-size:15px;color:${COLORS.body};">${country}</p>` : ''}
${meta ? `<p style="margin:12px 0 0;font-family:${SANS};font-size:13px;color:${COLORS.muted};">${meta}</p>` : ''}
</td></tr></table>`;
}

/** Image row for `placeCard`; `src` is an attribute-safe URL or placeholder. */
export const placeImage = (src) =>
  `<tr><td style="padding:0;line-height:0;"><img src="${src}" alt="" width="512" style="display:block;width:100%;max-width:512px;height:auto;max-height:280px;object-fit:cover;border:0;border-radius:18px 18px 0 0;" /></td></tr>`;

/**
 * A full-width photo in a post. `src` and `alt` must be attribute-safe (escaped
 * by the caller). Photos are stacked, not tiled: grids break in Outlook and Gmail.
 */
export const photo = (src, alt = '') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;"><tr><td style="padding:0;line-height:0;"><img src="${src}" alt="${alt}" width="480" style="display:block;width:100%;max-width:480px;height:auto;border:0;border-radius:14px;" /></td></tr></table>`;

/** One row of a digest: initial, "Name is in City, Country", dates. Values are escaped by the caller. */
export const personRow = ({ initial, title, detail }) =>
  `<tr>
<td valign="top" width="44" style="padding:14px 0;border-bottom:1px solid ${COLORS.line};">
<div style="width:34px;height:34px;line-height:34px;border-radius:17px;background:${COLORS.ink};color:#ffffff;text-align:center;font-family:${SANS};font-size:14px;font-weight:700;">${initial}</div>
</td>
<td style="padding:14px 0;border-bottom:1px solid ${COLORS.line};font-family:${SANS};">
<p style="margin:0;font-size:15px;line-height:1.4;color:${COLORS.ink};">${title}</p>
${detail ? `<p style="margin:3px 0 0;font-size:13px;color:${COLORS.muted};">${detail}</p>` : ''}
</td></tr>`;

export const personTable = (rows) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 24px;">${rows.join('')}</table>`;

// ---------------------------------------------------------------------------
// Outer layout
// ---------------------------------------------------------------------------

/**
 * Wraps body HTML in the Waldo layout.
 * @param {string} html Body HTML.
 * @param {object} opts
 * @param {string} opts.siteUrl  e.g. https://waldo.community
 * @param {string} [opts.logoUrl]
 * @param {string} [opts.preheader]       Inbox preview text (plain text).
 * @param {string} [opts.unsubscribeUrl]  Adds an unsubscribe link to the footer.
 * @param {string} [opts.reason]          "You're getting this because..." (trusted HTML).
 * @param {{name: string, url: string, style?: object}} [opts.brand]  Waldo Pro: sent from the
 *   person's own domain. The email takes their look (brandStyle.js), their name or logo
 *   heads it, and the footer is theirs apart from a small "Powered by Waldo" badge.
 */
export function renderLayout(html, opts = {}) {
  return opts.brand ? renderBrandedLayout(html, opts) : renderWaldoLayout(html, opts);
}

function renderWaldoLayout(html, { siteUrl, logoUrl, preheader = '', unsubscribeUrl, reason } = {}) {
  const site = String(siteUrl || 'https://waldo.community').replace(/\/$/, '');
  const logo = logoUrl || `${site}/waldo-logo.png`;
  const year = new Date().getFullYear();
  const footerLink = `color:${COLORS.muted};text-decoration:underline;`;
  const footerLines = [
    reason,
    unsubscribeUrl ? `<a href="${escapeHtml(unsubscribeUrl)}" style="${footerLink}">Unsubscribe</a> from these emails.` : '',
    `<a href="${site}/" style="${footerLink}">waldo.community</a> &nbsp;·&nbsp; <a href="https://x.com/waldocommunity" style="${footerLink}">@waldocommunity</a> &nbsp;·&nbsp; <a href="${site}/privacy" style="${footerLink}">Privacy</a>`,
    `© ${year} The Waldo Community Company<br />401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103`,
  ].filter(Boolean);
  const header = `<a href="${site}/" target="_blank"><img src="${logo}" alt="Waldo" height="28" style="display:block;height:28px;width:auto;border:0;" /></a>`;
  return documentShell({
    title: 'Waldo',
    preheader,
    paper: COLORS.paper,
    linkColor: COLORS.brand,
    header,
    card: `<tr><td class="w-card" style="background:${COLORS.surface};border:1px solid ${COLORS.line};border-radius:20px;padding:40px 40px 28px;">
${html}
</td></tr>`,
    footer: `<tr><td style="padding:24px 4px 0;font-family:${SANS};font-size:12px;line-height:1.7;color:${COLORS.faint};">
${footerLines.map((l) => `<p style="margin:0 0 8px;">${l}</p>`).join('\n')}
</td></tr>`,
  });
}

/** Swaps Waldo's colours and fonts in body HTML for the member's. */
function applyTheme(html, t) {
  const swaps = [
    [COLORS.paper, t.paper], [COLORS.surface, t.surface], [COLORS.ink, t.ink], [COLORS.body, t.body],
    [COLORS.muted, t.muted], [COLORS.faint, t.faint], [COLORS.line, t.line], [COLORS.brand, t.brand],
  ];
  let out = String(html);
  // Text on an accent-coloured button: white unless the accent is light.
  // (A placeholder, so the colour swaps below can't touch it.)
  out = out.replace(new RegExp(`(background:${COLORS.brand};[^"]*">\\s*<a [^>]*?color:)#ffffff`, 'gi'), '$1%%ON_BRAND%%');
  out = out.split(SANS).join(t.sans).split(SERIF).join(t.serif);
  for (const [from, to] of swaps) out = out.replace(new RegExp(from, 'gi'), to);
  return out.split('%%ON_BRAND%%').join(t.onBrand);
}

function renderBrandedLayout(html, { siteUrl, preheader = '', unsubscribeUrl, reason, brand } = {}) {
  const waldo = String(siteUrl || 'https://waldo.community').replace(/\/$/, '');
  const t = resolveStyle(brand.style, COLORS);
  const home = t.siteUrl || brand.url;
  const homeHost = String(home || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  const name = escapeHtml(t.siteName || brand.name);
  const header = t.logoUrl
    ? `<a href="${escapeHtml(home)}" target="_blank" style="text-decoration:none;"><img src="${escapeHtml(t.logoUrl)}" alt="${name}" height="36" style="display:inline-block;height:36px;width:auto;max-width:240px;border:0;" /></a>`
    : `<a href="${escapeHtml(home)}" target="_blank" style="font-family:${t.serif};font-size:22px;line-height:28px;color:${t.ink};text-decoration:none;">${name}</a>`;
  const footerLink = `color:${t.muted};text-decoration:underline;`;
  const footerLines = [
    reason ? applyTheme(reason, t) : '',
    [
      homeHost ? `<a href="${escapeHtml(home)}" style="${footerLink}">${escapeHtml(homeHost)}</a>` : '',
      unsubscribeUrl ? `<a href="${escapeHtml(unsubscribeUrl)}" style="${footerLink}">Unsubscribe</a>` : '',
    ].filter(Boolean).join(' &nbsp;·&nbsp; '),
  ].filter(Boolean);
  // Waldo's one mark on the email: a small, quiet badge, centred.
  const badgeBg = mixForBadge(t.paper);
  const badge = `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:16px auto 0;"><tr>
<td align="center" style="border-radius:999px;border:1px solid ${t.line};background:${badgeBg};">
<a href="${waldo}/" target="_blank" style="display:inline-block;padding:5px 12px;font-family:${SANS};font-size:11px;font-weight:600;line-height:1.2;color:${t.muted};text-decoration:none;">Powered by Waldo</a>
</td></tr></table>`;
  const body = applyTheme(html, t);
  const card = t.card
    ? `<tr><td class="w-card" style="background:${t.surface};border:1px solid ${t.line};border-radius:20px;padding:40px 40px 28px;">
${body}
</td></tr>`
    : `<tr><td class="w-card" style="padding:8px 4px 8px;">
${body}
</td></tr>`;
  return documentShell({
    title: name,
    preheader,
    paper: t.paper,
    linkColor: t.brand,
    fontCss: t.fontCss,
    header,
    headerAlign: t.logoUrl ? 'center' : 'left',
    card,
    footer: `<tr><td align="center" style="padding:28px 4px 0;font-family:${t.sans};font-size:12px;line-height:1.7;color:${t.faint};text-align:center;">
${footerLines.map((l) => `<p style="margin:0 0 6px;">${l}</p>`).join('\n')}
${badge}
</td></tr>`,
  });
}

// The badge sits on the page colour: a touch lighter or darker than it.
function mixForBadge(paper) {
  const n = parseInt(paper.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const dark = 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
  const shift = (c) => Math.max(0, Math.min(255, Math.round(dark ? c + (255 - c) * 0.06 : c * 0.985 + 255 * 0.015)));
  return `#${[r, g, b].map((c) => shift(c).toString(16).padStart(2, '0')).join('')}`;
}

function documentShell({ title, preheader, paper, linkColor, fontCss = '', header, headerAlign = 'left', card, footer }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${title}</title>
${fontCss ? `<link href="${escapeHtml(fontCss)}" rel="stylesheet" type="text/css" />\n` : ''}<style>
  @media (max-width: 600px) {
    .w-card { padding: 28px 22px !important; border-radius: 16px !important; }
    .w-outer { padding: 20px 12px 32px !important; }
  }
  a { color: ${linkColor}; }
</style>
</head>
<body style="margin:0;padding:0;background:${paper};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}${'&#847;&zwnj;&nbsp;'.repeat(preheader ? 40 : 0)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${paper};">
<tr><td align="center" class="w-outer" style="padding:32px 16px 48px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td align="${headerAlign}" style="padding:0 4px 20px;text-align:${headerAlign};">
${header}
</td></tr>
${card}
${footer}
</table>
</td></tr>
</table>
</body>
</html>`;
}

// Named entities the templates use (&rsquo; and friends); numeric ones are decoded generally.
const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  ndash: '–', mdash: '—', hellip: '…', rarr: '→', larr: '←',
  middot: '·', bull: '•', copy: '©', times: '×',
};

function decodeEntity(match, name) {
  if (name[0] === '#') {
    const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  }
  return NAMED_ENTITIES[name.toLowerCase()] ?? match;
}

/** Rough plain-text version of an email, sent alongside the HTML. */
export function htmlToText(html) {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<div style="display:none[\s\S]*?<\/div>/i, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
      const text = label.replace(/<[^>]+>/g, '').trim();
      return text && !href.startsWith('mailto:') ? `${text} (${href})` : text;
    })
    .replace(/<(br|\/p|\/h1|\/h2|\/tr|\/li)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#847;|&zwnj;/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
