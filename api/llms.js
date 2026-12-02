// /llms.txt (rewritten here in vercel.json): a plain-Markdown map of the site for
// AI assistants and answer engines (https://llmstxt.org), listing every Proximity
// city guide with this week's headline.
import { callFunction } from './_proximityData.js';
import { formatPeriod } from '../supabase/functions/_shared/proximityShared.js';

const SITE = 'https://waldo.community';

export async function GET() {
  let cities = [];
  try {
    cities = ((await callFunction('proximityCities')).body.cities || []).filter((c) => c.latest);
  } catch (err) {
    console.error('llms.txt:', err);
  }
  const guides = cities.map((c) => {
    const when = formatPeriod(c.latest.period_start, c.latest.period_end);
    return `- [Things to do in ${c.name} this week](${SITE}/proximity/${c.slug}): ${when}. ${c.latest.headline}`;
  });
  const text = `# Waldo

> Waldo is a travel journal for the cities you visit: log your trips, look back on everywhere you've been, and share your journal with the people you choose. City-level only, never GPS. Waldo also publishes Proximity, a free weekly guide to the best things to do in a city.

## Proximity city guides

Updated every Wednesday for the week starting Thursday. Each guide lists 8 to 12 picks (events, food and drink, nightlife, culture, outdoors) with dates, venues, prices and a link to the source each pick came from, plus short answers to common questions such as "What's on this weekend?".

${guides.join('\n') || '- New guides are published every Wednesday.'}

## About

- [How Proximity works](${SITE}/proximity/about): sources, how every pick is checked, and who writes it (AI, following an editorial brief).
- [All Proximity cities](${SITE}/proximity)
- [Waldo](${SITE}/): the travel journal.
- [Pricing](${SITE}/pricing)
- [Privacy Policy](${SITE}/privacy)
`;
  return new Response(text, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
