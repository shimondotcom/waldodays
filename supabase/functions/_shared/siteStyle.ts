// Waldo Pro: "Match my site". Reads the member's own website (the domain their
// updates subdomain belongs to, e.g. mayacohen.com for updates.mayacohen.com)
// and suggests an email style from it: background, text and accent colours,
// fonts, logo. The member can adjust everything afterwards (brandStyle.js).
//
// Only the member's own domain and its subdomains are fetched (no other hosts,
// no IP addresses), over https, with a short timeout and a size cap.
import { fontFromFamily, normalizeStyle, toHex, luminance, contrast } from './brandStyle.js';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

const MAX_BYTES = 600_000;
const TIMEOUT_MS = 7000;

function allowedUrl(raw: string, apex: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (/^[\d.]+$/.test(host) || host.includes(':')) return null;
    if (host !== apex && !host.endsWith(`.${apex}`)) return null;
    return url;
  } catch {
    return null;
  }
}

async function fetchText(url: URL, apex: string, accept: string): Promise<{ text: string; url: URL } | null> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(current, {
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { Accept: accept, 'User-Agent': 'Mozilla/5.0 (compatible; WaldoBot/1.0; +https://waldo.community)' },
      });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get('location');
        const nextUrl = next ? allowedUrl(new URL(next, current).toString(), apex) : null;
        if (!nextUrl) return null;
        current = nextUrl;
        continue;
      }
      if (!res.ok || !res.body) return null;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
      reader.cancel().catch(() => {});
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const c of chunks) { bytes.set(c.subarray(0, Math.min(c.length, size - offset)), offset); offset += c.length; }
      return { text: new TextDecoder().decode(bytes), url: current };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
};
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function findMeta(html: string, key: string): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const n = (attr(tag, 'name') || attr(tag, 'property')).toLowerCase();
    if (n === key) return decode(attr(tag, 'content'));
  }
  return '';
}

/** CSS custom properties (--name: value) with a colour value, first definition wins. */
function cssVariables(css: string): Map<string, string> {
  const vars = new Map<string, string>();
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]+)/g)) {
    const name = m[1].toLowerCase();
    if (!vars.has(name)) vars.set(name, m[2].trim());
  }
  return vars;
}

function resolveValue(value: string, vars: Map<string, string>, depth = 0): string {
  const v = value.trim();
  const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/i.exec(v);
  if (m && depth < 5) {
    const next = vars.get(m[1].toLowerCase()) ?? m[2] ?? '';
    return resolveValue(next, vars, depth + 1);
  }
  // Tailwind/shadcn style "hsl(var(--x))" or bare "222 47% 11%" values.
  const hsl = /^(?:hsla?\()?\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*\)?$/i.exec(v);
  if (hsl) return hslToHex(Number(hsl[1]), Number(hsl[2]), Number(hsl[3]));
  const inner = /^hsla?\(\s*var\(\s*(--[\w-]+)\s*\)\s*\)$/i.exec(v);
  if (inner && depth < 5) return resolveValue(vars.get(inner[1].toLowerCase()) ?? '', vars, depth + 1);
  return v;
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Declarations of the first rule whose selector list contains `selector` (e.g. "body", "a", "h1"). */
function ruleFor(css: string, selector: RegExp): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const selectors = m[1].split(',').map((s) => s.trim().toLowerCase());
    if (!selectors.some((s) => selector.test(s))) continue;
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':');
      if (i < 0) continue;
      const prop = d.slice(0, i).trim().toLowerCase();
      if (!out.has(prop)) out.set(prop, d.slice(i + 1).replace(/!important/i, '').trim());
    }
  }
  return out;
}

const colorOf = (value: string | undefined, vars: Map<string, string>) => {
  if (!value) return '';
  const v = resolveValue(value.split(/\s+(?![^(]*\))/).find((p) => /^(#|rgb|hsl|var\(|white|black)/i.test(p)) ?? value, vars);
  return toHex(v);
};

/**
 * Reads https://<apex> (or `siteUrl` when it's on the same domain) and returns
 * a suggested style. Throws when the site can't be read.
 */
export async function styleFromSite(domain: string, siteUrl?: string): Promise<Row> {
  const apex = domain.split('.').slice(-2).join('.');
  const start = allowedUrl(siteUrl || `https://${apex}/`, apex) ?? allowedUrl(`https://${apex}/`, apex)!;
  const page = (await fetchText(start, apex, 'text/html')) ?? (await fetchText(new URL(`https://www.${apex}/`), apex, 'text/html'));
  if (!page) throw new Error(`Couldn't open ${start.hostname}. Check the site is up, or set the look by hand.`);
  const html = page.text;
  const base = page.url;

  // CSS: inline <style> blocks plus up to three stylesheets from the same domain.
  let css = (html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi) ?? []).map((b) => b.replace(/<\/?style[^>]*>/gi, '')).join('\n');
  let fontCssUrl = '';
  const sheets: URL[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attr(tag, 'rel').toLowerCase();
    const href = decode(attr(tag, 'href'));
    if (!href) continue;
    let url: URL;
    try { url = new URL(href, base); } catch { continue; }
    if (/fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net/.test(url.hostname) && (rel.includes('stylesheet') || rel.includes('preload'))) {
      if (!fontCssUrl) fontCssUrl = url.toString();
      continue;
    }
    if (rel.includes('stylesheet') && allowedUrl(url.toString(), apex) && sheets.length < 3) sheets.push(url);
  }
  for (const sheet of sheets) {
    const got = await fetchText(sheet, apex, 'text/css');
    if (got) css += `\n${got.text}`;
  }
  // @import of a font service inside CSS.
  if (!fontCssUrl) {
    const imp = /@import\s+(?:url\()?["']?(https:\/\/fonts\.googleapis\.com\/[^"')\s]+)/i.exec(css);
    if (imp) fontCssUrl = imp[1];
  }

  const vars = cssVariables(css);
  const rootRule = ruleFor(css, /^(:root|html)$/);
  const body = ruleFor(css, /^(body|html\s*body|html)$/);
  const link = ruleFor(css, /^a$/);
  const h1 = ruleFor(css, /^(h1|h1,\s*h2)$/);
  const bodyTag = /<body\b[^>]*>/i.exec(html)?.[0] ?? '';
  const inlineBody = new Map(attr(bodyTag, 'style').split(';').map((d) => {
    const i = d.indexOf(':');
    return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()] as [string, string];
  }).filter(([k]) => k));

  const varColor = (...names: string[]) => {
    for (const n of names) {
      const v = vars.get(n);
      if (v) { const hex = toHex(resolveValue(v, vars)); if (hex) return hex; }
    }
    return '';
  };

  const background = colorOf(inlineBody.get('background-color') ?? inlineBody.get('background') ?? body.get('background-color') ?? body.get('background') ?? rootRule.get('background-color') ?? rootRule.get('background'), vars)
    || varColor('--background', '--bg', '--color-background', '--background-color', '--color-bg', '--wp--preset--color--base');
  const text = colorOf(inlineBody.get('color') ?? body.get('color') ?? rootRule.get('color'), vars)
    || varColor('--foreground', '--text', '--color-text', '--text-color', '--color-foreground', '--wp--preset--color--contrast');
  let accent = colorOf(link.get('color'), vars)
    || varColor('--primary', '--accent', '--color-primary', '--color-accent', '--brand', '--link', '--link-color', '--wp--preset--color--primary')
    || toHex(findMeta(html, 'theme-color'));
  // A link colour equal to the text colour isn't an accent.
  if (accent && text && accent === text) accent = varColor('--primary', '--accent', '--brand') || toHex(findMeta(html, 'theme-color')) || accent;

  const bodyFamily = resolveValue(inlineBody.get('font-family') ?? body.get('font-family') ?? rootRule.get('font-family') ?? '', vars)
    || resolveValue(vars.get('--font-sans') ?? vars.get('--font-body') ?? vars.get('--font-family') ?? '', vars);
  const headingFamily = resolveValue(h1.get('font-family') ?? vars.get('--font-heading') ?? vars.get('--font-display') ?? vars.get('--font-serif') ?? '', vars);
  const bodyFont = bodyFamily ? fontFromFamily(bodyFamily) : null;
  const headingFont = headingFamily ? fontFromFamily(headingFamily) : null;
  // Font families named in the Google Fonts link, when the CSS only names them by variable.
  const linkedFamilies = fontCssUrl
    ? [...new URL(fontCssUrl).searchParams.getAll('family')].flatMap((f) => f.split('|')).map((f) => f.split(':')[0].replace(/\+/g, ' ').trim()).filter(Boolean)
    : [];

  // Logo: an <img> that says "logo", else the touch icon. No SVGs (most mail apps don't show them).
  let logo = '';
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const hint = `${attr(tag, 'class')} ${attr(tag, 'alt')} ${attr(tag, 'id')} ${attr(tag, 'src')}`.toLowerCase();
    const src = decode(attr(tag, 'src'));
    if (!src || !hint.includes('logo') || /\.svg(\?|$)|^data:/i.test(src)) continue;
    try { logo = new URL(src, base).toString(); break; } catch { /* next */ }
  }
  if (!logo) {
    for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
      if (!/apple-touch-icon/i.test(attr(tag, 'rel'))) continue;
      try { logo = new URL(decode(attr(tag, 'href')), base).toString(); break; } catch { /* next */ }
    }
  }

  const siteName = findMeta(html, 'og:site_name') || (/<title[^>]*>([^<]{1,80})<\/title>/i.exec(html)?.[1] ?? '').split(/\s[|–—-]\s/)[0].trim();

  const style: Row = {
    background: background || undefined,
    text: text || undefined,
    accent: accent || undefined,
    font: bodyFont?.font && bodyFont.font !== 'sans' ? bodyFont.font : linkedFamilies[0] || bodyFont?.font || undefined,
    heading_font: headingFont?.font && headingFont.font !== bodyFont?.font ? headingFont.font : (linkedFamilies[1] && !headingFont ? linkedFamilies[1] : undefined),
    font_css_url: fontCssUrl || undefined,
    // Touch icons are square app icons: only use them as a logo if nothing better.
    logo_url: logo && !/apple-touch-icon/i.test(logo) ? logo : undefined,
    site_url: `${base.origin}/`,
    site_name: decode(siteName) || undefined,
  };
  // Keep the email readable even if the site's colours were only half found.
  if (style.background && style.text && contrast(style.background, style.text) < 3) delete style.text;
  if (style.background && !style.text) style.text = luminance(style.background) < 0.25 ? '#f5f5f4' : '#1c1917';
  if (style.background) { style.surface = style.background; style.card = false; }
  return normalizeStyle(style);
}
