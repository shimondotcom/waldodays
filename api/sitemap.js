// /sitemap.xml (rewritten here in vercel.json): the public pages plus every Proximity city guide.
import { callFunction } from './_proximityData.js';

const SITE = 'https://waldo.community';
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET() {
  let cities = [];
  try {
    cities = (await callFunction('proximityCities')).body.cities || [];
  } catch (err) {
    console.error('sitemap:', err);
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE}/`, changefreq: 'monthly' },
    { loc: `${SITE}/proximity`, lastmod: today, changefreq: 'weekly' },
    ...cities.filter((c) => c.latest).map((c) => ({ loc: `${SITE}/proximity/${c.slug}`, lastmod: c.latest.issue_date < today ? c.latest.issue_date : today, changefreq: 'weekly' })),
    { loc: `${SITE}/pricing`, changefreq: 'monthly' },
    { loc: `${SITE}/privacy`, changefreq: 'yearly' },
    { loc: `${SITE}/terms`, changefreq: 'yearly' },
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
