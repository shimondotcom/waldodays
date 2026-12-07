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

> Waldo emails your week to everyone you know. Post a few photos and a line or two, and every person on your list gets it in their inbox, from your name, with no algorithm deciding who sees it. You can see that it reached them, and replies come straight to you. Friends don't need an account. If they use Waldo too, everyone's photo updates and trips show up in the Updates tab, newest first.
>
> Connect Google Calendar and Waldo also tells your people where you are: it finds trips in your calendar (flights, hotel stays, multi-day events in another city), adds them to your travel journal, and on the day you arrive it emails the people you chose, so friends who live there know you're in town. Your journal also counts days per country and US state, for visas and tax residency (city-level only, never GPS). Waldo also publishes Proximity, a free weekly guide to the best things to do in a city.

## Proximity city guides

Updated every Wednesday for the week starting Thursday. Each guide lists 8 to 12 picks (events, food and drink, nightlife, culture, outdoors) with dates, venues, prices and a link to the source each pick came from, plus short answers to common questions such as "What's on this weekend?".

${guides.join('\n') || '- New guides are published every Wednesday.'}

## About

- [How Proximity works](${SITE}/proximity/about): sources, how every pick is checked, and who writes it (AI, following an editorial brief).
- [All Proximity cities](${SITE}/proximity)
- [Waldo](${SITE}/): share your week with everyone you know, by email, and tell your people when you land in their city.
- [Pricing](${SITE}/pricing)
- [Privacy Policy](${SITE}/privacy)
`;
  return new Response(text, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
