// Runs after `vite build`. Writes dist/privacy.html and dist/terms.html: copies of the built
// index.html with the full Privacy Policy / Terms text already inside #root, so the content is
// in the page source (crawlers, Google's OAuth branding check, no-JS readers). With
// the rewrites in vercel.json, Vercel serves them at /privacy and /terms. When the app's
// JavaScript loads, React renders the same page over it (src/components/LegalPage.jsx).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { legalPages, EFFECTIVE_DATE } from '../src/content/legal.js';
import { MENU_FEATURES } from '../src/content/features.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = readFileSync(`${dist}index.html`, 'utf8');
const SITE = 'https://waldodays.com';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const P = 'text-[15px] leading-7 text-gray-700';
const para = (text, margin) => `<p class="${margin} ${P}">${esc(text)}</p>`;

// Static copy of src/components/SiteFooter.jsx.
const footer = () => `<footer class="border-t border-gray-200 bg-paper">
<div class="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 sm:grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
<div><a href="/" aria-label="Waldo home"><img src="/waldo-logo.png" alt="Waldo" class="h-7"></a><p class="mt-4 text-sm text-gray-500 max-w-xs leading-relaxed">Your calendar knows where you’ll be. Waldo lets your people know too.</p><a href="https://x.com/WaldoCommunity" class="mt-5 inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-ink"><svg viewBox="0 0 24 24" class="w-4 h-4" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg> Follow @WaldoCommunity</a></div>
<div><p class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Features</p><ul class="mt-4 space-y-2.5 text-sm text-gray-600">${MENU_FEATURES.map((f) => `<li><a href="${f.path}" class="hover:text-ink">${esc(f.name)}</a></li>`).join('')}</ul></div>
<div><p class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Product</p><ul class="mt-4 space-y-2.5 text-sm text-gray-600"><li><a href="/login?mode=signup" class="hover:text-ink">Create an account</a></li><li><a href="/login" class="hover:text-ink">Sign in</a></li><li><a href="/pricing" class="hover:text-ink">Pricing</a></li></ul></div>
<div><p class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Legal</p><ul class="mt-4 space-y-2.5 text-sm text-gray-600"><li><a href="/privacy" class="hover:text-ink">Privacy Policy</a></li><li><a href="/terms" class="hover:text-ink">Terms of Service</a></li></ul></div>
</div>
<div class="border-t border-gray-200"><div class="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap justify-between gap-x-6 gap-y-2 text-xs text-gray-400"><span>© ${new Date().getFullYear()} Ageless Industries, LLC</span><a href="/open-source" class="hover:text-ink">Open source</a></div></div>
</footer>`;

// Static copy of src/components/LegalPage.jsx.
function body(page) {
  const sections = page.sections
    .map((s) => {
      const parts = [`<h2 class="text-xl font-semibold text-ink">${esc(s.heading)}</h2>`];
      for (const p of s.paragraphs ?? []) parts.push(para(p, 'mt-3'));
      if (s.items) {
        const lis = s.items.map((i) => `<li>${esc(i)}</li>`).join('');
        parts.push(`<ul class="mt-3 list-disc pl-5 space-y-2 marker:text-brand ${P}">${lis}</ul>`);
      }
      for (const p of s.after ?? []) parts.push(para(p, 'mt-3'));
      return `<section id="${esc(s.id)}" class="mt-12 scroll-mt-6">${parts.join('')}</section>`;
    })
    .join('\n');

  return `<div class="min-h-screen bg-paper">
<header class="border-b border-gray-200 px-4 sm:px-6"><div class="max-w-6xl mx-auto h-16 flex items-center justify-between"><a href="/" aria-label="Waldo home"><img src="/waldo-logo.png" alt="Waldo" class="h-8"></a><a href="/" class="text-sm font-medium text-gray-600 hover:text-ink">Back to Waldo</a></div></header>
<main class="max-w-2xl mx-auto px-4 sm:px-6 py-14 md:py-20">
<p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Legal</p>
<h1 class="font-display text-5xl md:text-6xl leading-[1.05] mt-3 text-ink">${esc(page.title)}</h1>
<p class="mt-3 text-sm text-gray-500">Effective ${esc(EFFECTIVE_DATE)}</p>
${page.intro.map((p) => para(p, 'mt-6')).join('\n')}
${sections}
</main>
${footer()}
</div>`;
}

for (const page of legalPages) {
  const head = [
    `<title>${esc(page.title)} – Waldo</title>`,
    `<link rel="canonical" href="${SITE}${page.path}" />`,
  ].join('\n    ');

  const description = /<meta name="description" content="[^"]*" \/>/;
  if (
    !template.includes('<title>Waldo</title>') ||
    !description.test(template) ||
    !template.includes('<div id="root"></div>')
  ) {
    throw new Error('dist/index.html no longer has the expected <title>, description or #root placeholder');
  }
  const html = template
    .replace('<title>Waldo</title>', head)
    .replace(description, `<meta name="description" content="${esc(page.description)}" />`)
    .replace('<div id="root"></div>', `<div id="root">${body(page)}</div>`);

  const file = `${dist}${page.path.slice(1)}.html`;
  writeFileSync(file, html);
  console.log(`prerendered ${page.path} -> ${file} (${html.length} bytes)`);
}
