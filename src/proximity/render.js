// Markup for the Proximity pages, as HTML strings, so the server-rendered SEO
// pages (api/proximity.js) and the React pages (src/pages/proximity/*) show
// exactly the same thing: React drops these strings in with
// dangerouslySetInnerHTML and adds the interactive parts (search, sign-up).
// Every value from the database goes through esc(). Plain JS: no imports
// with the "@/" alias, no JSX, no browser APIs (it also runs in Node).
import {
  cityPath, cityPlace, formatPeriod, groupItems, guideAnswers, hostOf, waldoSignupUrl,
} from '../../supabase/functions/_shared/proximityShared.js';

export const SITE = 'https://waldo.community';

export const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ext = 'target="_blank" rel="noopener"';
const arrow = '<svg aria-hidden="true" class="inline w-3.5 h-3.5 -mt-0.5 ml-1 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>';

/** The Proximity wordmark (links to /proximity). */
export const wordmarkHtml = () =>
  `<a href="/proximity" class="inline-flex items-center gap-2 text-ink" aria-label="Proximity home"><span class="relative flex h-2.5 w-2.5"><span class="absolute inline-flex h-full w-full rounded-full bg-brand opacity-50 animate-ping-slow"></span><span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand"></span></span><span class="font-display italic text-[1.7rem] leading-none">Proximity</span></a>`;

/** Top of a guide page: what, where, when, headline and intro. */
export function guideHeroHtml({ city, guide, latest = true, today = new Date().toISOString().slice(0, 10) }) {
  const period = formatPeriod(guide.period_start, guide.period_end);
  const past = guide.period_end < today;
  const note = !latest
    ? `<p class="mt-5 text-sm text-gray-500">An archived issue. <a href="${cityPath(city.slug)}" class="text-ink underline underline-offset-4">See this week in ${esc(city.name)}</a>.</p>`
    : past
      ? `<p class="mt-5 text-sm text-gray-500">This is our latest ${esc(city.name)} issue; the next one lands Thursday.</p>`
      : '';
  return `<p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">${esc(cityPlace(city))} · ${esc(period)}</p>
<h1 class="font-display text-[2.6rem] leading-[1.04] sm:text-6xl mt-4 text-ink">${latest ? `Things to do in ${esc(city.name)} this week` : `${esc(city.name)}, ${esc(period)}`}</h1>
<p class="font-display italic text-2xl sm:text-[1.75rem] leading-snug text-gray-700 mt-5">${esc(guide.headline)}</p>
<p class="mt-5 text-[17px] leading-8 text-gray-700">${esc(guide.intro)}</p>${note}`;
}

function itemHtml(item) {
  const top = [item.when, item.neighborhood].filter(Boolean).map(esc).join(' · ');
  const bottom = [item.venue, item.price].filter(Boolean).map(esc);
  bottom.push(`via <a href="${esc(item.source_url)}" ${ext} class="underline underline-offset-2 hover:text-ink">${esc(item.source_name || hostOf(item.source_url))}</a>`);
  return `<article class="py-7 border-t border-gray-200 first:border-t-0">
${top ? `<p class="text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">${top}</p>` : ''}
<h3 class="font-display text-[1.7rem] leading-tight text-ink mt-2"><a href="${esc(item.url)}" ${ext} class="hover:text-brand transition-colors">${esc(item.title)}${arrow}</a></h3>
<p class="mt-3 text-[15px] leading-7 text-gray-700">${esc(item.description)}</p>
<p class="mt-3 text-sm text-gray-500">${bottom.join(' · ')}</p>
</article>`;
}

/** The picks, grouped into sections. */
export function guideItemsHtml(guide) {
  return groupItems(guide.items)
    .map((s, i) => `<section class="mt-16 first:mt-0" id="${s.id}">
<div class="flex items-baseline gap-4 border-b border-ink pb-3"><span class="font-display text-brand text-2xl">${String(i + 1).padStart(2, '0')}</span><h2 class="font-display text-3xl sm:text-4xl text-ink">${esc(s.label)}</h2><p class="hidden sm:block ml-auto text-sm text-gray-500">${esc(s.blurb)}</p></div>
${s.items.map(itemHtml).join('\n')}
</section>`)
    .join('\n');
}

/** The Waldo sign-up pitch. */
export function waldoPitchHtml(city) {
  return `<section class="rounded-3xl bg-ink text-paper p-8 sm:p-10 relative overflow-hidden">
<p class="text-xs font-semibold uppercase tracking-[0.18em] text-paper/60">From the makers of Proximity</p>
<h2 class="font-display text-4xl sm:text-5xl leading-[1.05] mt-3">Going somewhere? <em>Your people will know.</em></h2>
<p class="mt-4 text-paper/75 leading-relaxed max-w-xl"><strong class="text-paper">Waldo</strong> reads your Google Calendar and finds your trips. On the day you land, it emails the people you choose ("Maya is in Lisbon, Dec 10–14"), so friends who live there know you're in town. No posting, no feed, and you can see who got it. Your friends don't need an app or an account.</p>
<a href="${esc(waldoSignupUrl('', city.slug, 'web'))}" class="mt-7 inline-flex items-center justify-center h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium transition-colors">Try Waldo, free</a>
</section>`;
}

/** Past issues and other cities, at the bottom of a guide. */
export function guideFooterHtml({ city, guide, issues = [], cities = [] }) {
  const past = issues.filter((i) => i.issue_date !== guide.issue_date).slice(0, 8);
  const others = cities.filter((c) => c.slug !== city.slug && c.latest).slice(0, 12);
  const parts = [];
  if (past.length) {
    parts.push(`<div><h2 class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Past ${esc(city.name)} issues</h2><ul class="mt-4 space-y-3">${past
      .map((i) => `<li><a href="${cityPath(city.slug, i.issue_date)}" class="group block"><span class="text-sm text-gray-500">${esc(formatPeriod(i.period_start, i.period_end))}</span><span class="block text-ink group-hover:text-brand transition-colors">${esc(i.headline)}</span></a></li>`)
      .join('')}</ul></div>`);
  }
  if (others.length) {
    parts.push(`<div><h2 class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">More cities</h2><ul class="mt-4 flex flex-wrap gap-2">${others
      .map((c) => `<li><a href="${cityPath(c.slug)}" class="inline-block rounded-full border border-gray-300 px-3.5 py-1.5 text-sm text-gray-700 hover:border-ink hover:text-ink transition-colors">${esc(c.name)}</a></li>`)
      .join('')}</ul></div>`);
  }
  parts.push(`<p class="text-xs leading-relaxed text-gray-400 md:col-span-2">Proximity is researched and written by AI each week from local guides, newspapers, listings and social posts, and every pick is checked against the page it came from. Times and prices change: check with the venue before you go. <a href="/proximity/about" class="underline underline-offset-2 hover:text-ink">How Proximity works</a>.</p>`);
  return `<div class="grid gap-10 md:grid-cols-2">${parts.join('\n')}</div>`;
}

/** City cards on /proximity. */
export function cityGridHtml(cities) {
  return `<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${cities
    .map((c) => `<li><a href="${cityPath(c.slug)}" class="group flex flex-col h-full rounded-2xl border border-gray-200 bg-surface p-6 hover:border-ink/40 hover:-translate-y-0.5 transition-all">
<span class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">${esc(c.country || '')}</span>
<span class="font-display text-3xl text-ink mt-1">${esc(c.name)}</span>
<span class="mt-3 text-[15px] leading-6 text-gray-600 flex-1">${c.latest ? esc(c.latest.headline) : 'First issue coming Thursday.'}</span>
<span class="mt-5 text-sm font-medium text-ink group-hover:text-brand transition-colors">${c.latest ? `This week · ${esc(formatPeriod(c.latest.period_start, c.latest.period_end, { year: false }))}` : 'Get the first issue'} →</span>
</a></li>`)
    .join('\n')}</ul>`;
}

/** Hero copy on /proximity (the search box is added below it). */
export const indexHeroHtml = () =>
  `<p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">A weekly city guide by Waldo</p>
<h1 class="font-display text-[3rem] leading-[1.02] sm:text-7xl mt-4 text-ink">What's good in your city <em class="text-brand">this week.</em></h1>
<p class="mt-6 text-lg text-gray-600 leading-relaxed max-w-2xl">Proximity reads what locals read (city blogs, culture pages, listings, the accounts everyone follows) and boils it down to the 10 or so things actually worth leaving the house for. Pick your city to read this week's guide, or have it land in your inbox every Thursday.</p>`;

/** "How it works" strip on /proximity. */
export const indexHowHtml = () =>
  `<ol class="grid gap-8 md:grid-cols-3">${[
    ['01', 'We read the city', 'Every week AI goes through local guides, papers, venue calendars, ticketing sites and social posts for your city.'],
    ['02', 'We check the picks', 'Every pick is checked against the page it came from: right dates, real venues, links that work.'],
    ['03', 'You go out', 'A short, opinionated guide on the web and in your inbox, Thursday morning, just in time for the weekend.'],
  ]
    .map(([n, t, b]) => `<li><span class="font-display text-brand text-3xl">${n}</span><h3 class="text-lg font-semibold text-ink mt-2">${t}</h3><p class="mt-2 text-gray-600 leading-relaxed">${b}</p></li>`)
    .join('')}</ol>
<p class="mt-10 text-sm text-gray-600"><a href="/proximity/about" class="font-medium text-ink underline underline-offset-4 hover:text-brand">How Proximity works: sources, checks and who writes it</a></p>`;

/** Heading of the newsletter sign-up box on /proximity (the form itself is React). */
export const subscribeIntroHtml = () =>
  `<p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">The newsletter</p>
<h2 class="font-display text-4xl sm:text-5xl leading-[1.05] mt-3 text-ink">Your city's best week, <em>every Thursday.</em></h2>
<p class="mt-4 text-gray-600 leading-relaxed max-w-2xl">One short email before the weekend with the 10 or so things worth leaving the house for. Free, and one click to unsubscribe.</p>`;

/** "The short version": the first quick answer, right under the intro (current week only). */
export function shortAnswerHtml(city, guide) {
  const first = guideAnswers(city, guide)[0];
  if (!first) return '';
  return `<section class="mt-8 rounded-2xl border-l-4 border-brand bg-surface px-5 py-4" aria-label="The short version">
<h2 class="text-sm font-semibold text-ink">${esc(first.q)}</h2>
<p class="mt-1.5 text-[15px] leading-7 text-gray-700">${esc(first.a)}</p>
</section>`;
}

/** All quick answers, after the picks (current week only). */
export function answersHtml(city, guide) {
  const answers = guideAnswers(city, guide);
  if (!answers.length) return '';
  return `<section class="mt-20" id="quick-answers">
<div class="border-b border-ink pb-3"><h2 class="font-display text-3xl sm:text-4xl text-ink">${esc(city.name)} this week: quick answers</h2></div>
${answers.map((x) => `<div class="py-6 border-b border-gray-200"><h3 class="text-lg font-semibold text-ink">${esc(x.q)}</h3><p class="mt-2 text-[15px] leading-7 text-gray-700">${esc(x.a)}</p></div>`).join('\n')}
</section>`;
}

/** Content of /proximity/about. */
export const ABOUT = {
  title: 'How Proximity works',
  description: 'How Proximity picks the best things to do in each city every week: the sources it reads, how every pick is checked, and who writes it.',
};

export function aboutHtml(cities = []) {
  const P = 'mt-4 text-[17px] leading-8 text-gray-700';
  const H = 'font-display text-3xl sm:text-4xl text-ink mt-14';
  const covered = cities.map((c) => `<a href="${cityPath(c.slug)}" class="underline underline-offset-2 hover:text-ink">${esc(c.name)}</a>`);
  return `<p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">About Proximity</p>
<h1 class="font-display text-[2.6rem] leading-[1.04] sm:text-6xl mt-4 text-ink">How Proximity works</h1>
<p class="${P}">Proximity is a free weekly guide to the best things to do in a city: concerts, parties, pop-ups, openings, markets, exhibitions and places worth going right now. A new issue comes out every Wednesday for the week starting Thursday, on the web and by email.</p>

<h2 class="${H}">Where the picks come from</h2>
<p class="${P}">Each week, an AI researcher reads what locals read for that city: culture and nightlife guides (the city's "Secret" sites, Time Out, Thrillist, Eater, The Infatuation, Resident Advisor), local newspapers' weekend and culture sections, venue and museum calendars, ticketing pages, official city listings, and posts from well-known local accounts. It then picks 8 to 12 things worth leaving the house for, favouring the new, specific and local over the famous and obvious.</p>

<h2 class="${H}">How every pick is checked</h2>
<ul class="mt-4 space-y-3 text-[17px] leading-8 text-gray-700 list-disc pl-5 marker:text-brand">
<li><strong class="text-ink">Real sources only.</strong> Every pick links to the page it came from, and that page must have turned up in the week's research. A pick whose source can't be traced is dropped.</li>
<li><strong class="text-ink">Links that work.</strong> Source and venue links are checked automatically; picks whose source page is gone are removed.</li>
<li><strong class="text-ink">The right dates.</strong> Dated picks must fall inside the issue's week, confirmed on the source page.</li>
<li><strong class="text-ink">Nothing paid.</strong> Picks are not sponsored and venues can't pay to be included.</li>
</ul>

<h2 class="${H}">Who writes it</h2>
<p class="${P}">Proximity is researched and written by Claude, an AI model made by Anthropic, following an editorial brief from the Waldo team, and published by <a href="/" class="underline underline-offset-2 hover:text-ink">Waldo</a>, which reads your Google Calendar and emails the people you choose when you arrive somewhere new. AI can still get things wrong and plans change, so check times and prices with the venue before you go. Spotted a mistake? Tell us on X at <a href="https://x.com/waldocommunity" class="underline underline-offset-2 hover:text-ink">@waldocommunity</a>.</p>

<h2 class="${H}">Cities</h2>
<p class="${P}">${covered.length ? `Proximity currently covers ${covered.join(', ')}.` : 'Proximity covers a growing list of cities.'} We add cities as readers request them: if yours is missing, <a href="/proximity#subscribe" class="underline underline-offset-2 hover:text-ink">ask for it here</a>.</p>`;
}
