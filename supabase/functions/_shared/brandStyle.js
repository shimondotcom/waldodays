// Waldo Pro: the look of emails sent from a member's own domain, so an update
// from updates.mayacohen.com looks like mayacohen.com rather than like Waldo.
//
// A style is { accent, background, surface, text, font, heading_font,
// font_css_url, logo_url, site_url, site_name, card }. Every field is optional;
// normalizeStyle() keeps only safe values. Pure JavaScript (no Deno or browser
// APIs): the edge functions use it to send and the app uses it to preview.

const HEX = /^#[0-9a-f]{6}$/;

const GENERIC = {
  sans: "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif",
  serif: "Georgia,'Times New Roman',serif",
  mono: "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace",
};

// Families that are really "the system font": use the plain stack for them.
const SYSTEM_FONTS = new Set([
  '-apple-system', 'blinkmacsystemfont', 'system-ui', 'ui-sans-serif', 'segoe ui', 'helvetica', 'helvetica neue',
  'arial', 'sans-serif', 'roboto', 'ui-serif', 'serif', 'georgia', 'times new roman', 'times', 'ui-monospace',
  'monospace', 'menlo', 'consolas', 'courier new', 'inherit', 'initial', 'var',
]);

/** "#abc" / "#AABBCC" / "rgb(1,2,3)" -> "#aabbcc", or '' if it isn't a solid colour. */
export function toHex(value) {
  const v = String(value ?? '').trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(v);
  if (m) return `#${m[1].split('').map((c) => c + c).join('')}`;
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(v);
  if (m) return `#${m[1]}`;
  m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(v);
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) < (m[4].endsWith('%') ? 90 : 0.9)) return '';
    return `#${[m[1], m[2], m[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`;
  }
  if (v === 'white' || v === '#fff') return '#ffffff';
  if (v === 'black') return '#000000';
  return '';
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (c) => `#${c.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('')}`;

/** Mixes `a` towards `b` by `t` (0..1). */
export function mix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return hexOf(x.map((n, i) => n + (y[i] - n) * t));
}

export function luminance(hex) {
  const [r, g, b] = rgb(hex).map((n) => {
    const c = n / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on `bg`. */
export const readableOn = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111');

const cleanFontName = (name) => String(name ?? '').replace(/["';{}<>\\]/g, '').trim().slice(0, 60);

/** A font setting ('sans', 'serif', 'mono' or a family name like "Inter") -> a CSS stack. */
export function fontStack(font, fallback = 'sans') {
  const generic = GENERIC[font] ? font : null;
  if (generic) return GENERIC[generic];
  const name = cleanFontName(font);
  if (!name) return GENERIC[fallback] || GENERIC.sans;
  const base = /serif$/i.test(fallback) || fallback === 'serif' ? 'serif' : fallback === 'mono' ? 'mono' : 'sans';
  return `'${name}',${GENERIC[base]}`;
}

/** Turns a CSS font-family list into a font setting: a family name, or 'sans' / 'serif' / 'mono'. */
export function fontFromFamily(family) {
  const parts = String(family ?? '').split(',').map((p) => p.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  const generic = /monospace/i.test(family) ? 'mono' : /(^|,)\s*serif\b|ui-serif|georgia|times/i.test(family) && !/sans-serif/i.test(family) ? 'serif' : 'sans';
  const named = parts.find((p) => !SYSTEM_FONTS.has(p.toLowerCase()) && !/^var\(/i.test(p) && !/^__/.test(p));
  return { font: named ? cleanFontName(named) : generic, generic };
}

const httpsUrl = (value, { hosts } = {}) => {
  try {
    const url = new URL(String(value ?? '').trim());
    if (url.protocol !== 'https:') return '';
    if (hosts && !hosts.includes(url.hostname)) return '';
    return url.toString();
  } catch {
    return '';
  }
};

/** Keeps only safe, well-formed values. Unknown keys are dropped. */
export function normalizeStyle(input) {
  const s = input && typeof input === 'object' ? input : {};
  const out = {};
  for (const key of ['accent', 'background', 'surface', 'text']) {
    const hex = toHex(s[key]);
    if (HEX.test(hex)) out[key] = hex;
  }
  for (const key of ['font', 'heading_font']) {
    const v = GENERIC[s[key]] ? s[key] : cleanFontName(s[key]);
    if (v) out[key] = v;
  }
  const css = httpsUrl(s.font_css_url, { hosts: ['fonts.googleapis.com', 'fonts.bunny.net', 'use.typekit.net'] });
  if (css) out.font_css_url = css;
  const logo = httpsUrl(s.logo_url);
  if (logo && !/\.svg(\?|$)/i.test(logo)) out.logo_url = logo; // most mail apps don't show SVG
  const site = httpsUrl(s.site_url);
  if (site) out.site_url = site;
  const siteName = String(s.site_name ?? '').replace(/[<>]/g, '').trim().slice(0, 60);
  if (siteName) out.site_name = siteName;
  if (typeof s.card === 'boolean') out.card = s.card;
  return out;
}

/**
 * The full palette and fonts for a style, filling gaps from Waldo's defaults
 * and keeping text readable on the chosen background.
 */
export function resolveStyle(style, defaults) {
  const s = normalizeStyle(style);
  const background = s.background || defaults.paper;
  const surface = s.surface || (s.background ? s.background : defaults.surface);
  let ink = s.text || (luminance(surface) < 0.25 ? '#f5f5f4' : defaults.ink);
  if (contrast(ink, surface) < 4.5) ink = readableOn(surface);
  let accent = s.accent || defaults.brand;
  if (contrast(accent, surface) < 2.2) accent = ink; // a pale accent on a pale page: use the text colour
  return {
    paper: background,
    surface,
    ink,
    body: mix(ink, surface, 0.12),
    muted: mix(ink, surface, 0.42),
    faint: mix(ink, background, 0.55),
    line: mix(ink, surface, 0.86),
    brand: accent,
    onBrand: readableOn(accent),
    sans: fontStack(s.font || 'sans'),
    serif: s.heading_font ? fontStack(s.heading_font, 'serif') : s.font ? fontStack(s.font) : GENERIC.serif,
    fontCss: s.font_css_url || '',
    logoUrl: s.logo_url || '',
    siteUrl: s.site_url || '',
    siteName: s.site_name || '',
    card: s.card !== false,
  };
}

export const FONT_STACKS = GENERIC;
