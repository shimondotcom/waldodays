// Runs after `vite build`. Writes dist/privacy.html and dist/terms.html: copies of the built
// index.html with the full Privacy Policy / Terms text already inside #root, so the content is
// in the page source (crawlers, Google's OAuth branding check, no-JS readers). With
// the rewrites in vercel.json, Vercel serves them at /privacy and /terms. When the app's
// JavaScript loads, React renders the same page over it (src/components/LegalPage.jsx).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { legalPages, EFFECTIVE_DATE } from '../src/content/legal.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = readFileSync(`${dist}index.html`, 'utf8');
const SITE = 'https://waldo.community';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const P = 'text-[15px] leading-7 text-gray-700';
const para = (text, margin) => `<p class="${margin} ${P}">${esc(text)}</p>`;

function body(page) {
  const sections = page.sections
    .map((s) => {
      const parts = [`<h2 class="text-lg font-semibold text-gray-900">${esc(s.heading)}</h2>`];
      for (const p of s.paragraphs ?? []) parts.push(para(p, 'mt-3'));
      if (s.items) {
        const lis = s.items.map((i) => `<li>${esc(i)}</li>`).join('');
        parts.push(`<ul class="mt-3 list-disc pl-5 space-y-2 ${P}">${lis}</ul>`);
      }
      for (const p of s.after ?? []) parts.push(para(p, 'mt-3'));
      return `<section id="${esc(s.id)}" class="mt-10">${parts.join('')}</section>`;
    })
    .join('\n');

  return `<div class="min-h-screen bg-surface">
<header class="border-b border-gray-100 px-6 py-4"><a href="/" aria-label="Waldo home"><img src="/waldo-logo.png" alt="Waldo" class="h-8"></a></header>
<main class="max-w-2xl mx-auto px-6 py-12">
<h1 class="text-3xl font-bold tracking-tight text-gray-900">${esc(page.title)}</h1>
<p class="mt-2 text-sm text-gray-500">Effective ${esc(EFFECTIVE_DATE)}</p>
${page.intro.map((p) => para(p, 'mt-6')).join('\n')}
${sections}
</main>
<footer class="border-t border-gray-100 px-6 py-4 flex flex-wrap items-center justify-center gap-4 text-xs text-gray-400"><span>© ${new Date().getFullYear()} Waldo</span><a href="/privacy" class="hover:text-[#E53935]">Privacy Policy</a><a href="/terms" class="hover:text-[#E53935]">Terms of Service</a></footer>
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
