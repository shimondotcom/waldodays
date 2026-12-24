// Runs after `vite build`. Writes dist/<feature>.html for each feature page
// (src/content/features.js): the built index.html with that page's own title,
// description and link-preview text. The rewrites in vercel.json serve them.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FEATURES, featureTitle } from '../src/content/features.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = readFileSync(`${dist}index.html`, 'utf8');
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const SITE = 'https://waldodays.com';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function swap(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`dist/index.html no longer matches ${pattern}`);
  return html.replace(pattern, () => replacement);
}

for (const f of FEATURES) {
  if (!vercel.rewrites.some((r) => r.source === f.path && r.destination === `${f.path}.html`)) {
    throw new Error(`vercel.json has no rewrite for ${f.path}`);
  }
  const title = esc(featureTitle(f));
  const description = esc(f.description);
  let html = swap(template, /<title>Waldo<\/title>/, `<title>${title}</title>\n    <link rel="canonical" href="${SITE}${f.path}" />`);
  html = swap(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`);
  html = swap(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`);
  html = swap(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`);
  writeFileSync(`${dist}${f.path.slice(1)}.html`, html);
  console.log(`prerendered ${f.path}`);
}
