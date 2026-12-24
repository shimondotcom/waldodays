// /sitemap.xml (rewritten here in vercel.json): the public pages.
import { FEATURES } from '../src/content/features.js';

const SITE = 'https://waldodays.com';

export async function GET() {
  const urls = [
    { loc: `${SITE}/`, changefreq: 'monthly' },
    ...FEATURES.map((f) => ({ loc: `${SITE}${f.path}`, changefreq: 'monthly' })),
    { loc: `${SITE}/pricing`, changefreq: 'monthly' },
    { loc: `${SITE}/privacy`, changefreq: 'yearly' },
    { loc: `${SITE}/terms`, changefreq: 'yearly' },
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><changefreq>${u.changefreq}</changefreq></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
