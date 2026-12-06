// Server-rendered Proximity pages for search engines and link previews:
//   /proximity                       index of cities
//   /proximity/<city>                this week's guide
//   /proximity/<city>/<YYYY-MM-DD>   a past issue
// vercel.json rewrites those paths here. The response is the built index.html
// with the page already inside #root (markup from src/proximity/render.js),
// the right <title>, description, canonical URL, Open Graph tags and JSON-LD,
// plus the data in window.__PROXIMITY__ so React takes over without refetching.
// /proximity/confirm and /proximity/unsubscribe get the plain app.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  ABOUT, SITE, aboutHtml, answersHtml, cityGridHtml, esc, guideFooterHtml, guideHeroHtml, guideItemsHtml, indexHeroHtml, indexHowHtml,
  shortAnswerHtml, subscribeIntroHtml, waldoPitchHtml, wordmarkHtml,
} from '../src/proximity/render.js';
import { cityPath, cityPlace, guideAnswers, guideTitle, metaDescription } from '../supabase/functions/_shared/proximityShared.js';
import { callFunction } from './_proximityData.js';

let template = null;
const looksRight = (html) => html.includes('<title>Waldo</title>') && html.includes('<div id="root"></div>');

// The built index.html is bundled with this function (vercel.json "includeFiles"), so it is read
// from disk. Fetching it over HTTP only works where the deployment isn't password-protected.
async function getTemplate(origin) {
  if (template) return template;
  let html = '';
  try {
    html = readFileSync(fileURLToPath(new URL('../dist/index.html', import.meta.url)), 'utf8');
  } catch {
    html = await (await fetch(`${origin}/index.html`)).text();
  }
  if (!looksRight(html)) throw new Error('index.html no longer has the expected <title> or #root placeholder');
  template = html;
  return html;
}

const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

// Static copy of src/components/proximity/ProximityShell.jsx and SiteFooter.jsx.
const shell = (inner) => `<div class="min-h-screen bg-paper text-ink flex flex-col">
<header class="border-b border-gray-200"><div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4"><div class="flex items-center gap-3"><span>${wordmarkHtml()}</span><span class="hidden sm:inline text-sm text-gray-400">by</span><a href="/" aria-label="Waldo home" class="hidden sm:inline"><img src="/waldo-logo.png" alt="Waldo" class="h-5"></a></div><a href="/login?mode=signup&amp;utm_source=proximity&amp;utm_medium=web&amp;utm_campaign=header" class="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">Try Waldo</a></div></header>
<main class="flex-1">${inner}</main>
<footer class="border-t border-gray-200 bg-paper"><div class="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]"><div><a href="/" aria-label="Waldo home"><img src="/waldo-logo.png" alt="Waldo" class="h-7"></a><p class="mt-4 text-sm text-gray-500 max-w-xs leading-relaxed">Effortless day tracking for every country. Connect your Google Calendar and Waldo keeps the count.</p></div><div><p class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Product</p><ul class="mt-4 space-y-2.5 text-sm text-gray-600"><li><a href="/login?mode=signup" class="hover:text-ink">Create an account</a></li><li><a href="/login" class="hover:text-ink">Sign in</a></li><li><a href="/pricing" class="hover:text-ink">Pricing</a></li><li><a href="/proximity" class="hover:text-ink">Proximity city guides</a></li><li><a href="https://x.com/waldocommunity" class="hover:text-ink">@waldocommunity on X</a></li></ul></div><div><p class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Legal</p><ul class="mt-4 space-y-2.5 text-sm text-gray-600"><li><a href="/privacy" class="hover:text-ink">Privacy Policy</a></li><li><a href="/terms" class="hover:text-ink">Terms of Service</a></li></ul></div></div><div class="border-t border-gray-200"><div class="max-w-6xl mx-auto px-4 sm:px-6 py-5 text-xs text-gray-400">© ${new Date().getFullYear()} The Waldo Community Company</div></div></footer>
</div>`;

// Static copy of the search box in src/components/proximity/CitySearch.jsx (React replaces it).
const searchBox = () => `<div class="relative w-full max-w-xl"><form role="search" action="/proximity" class="flex items-center gap-2 rounded-full border border-gray-300 bg-surface shadow-[0_12px_40px_-24px_rgba(28,25,23,0.45)] h-16 pl-6 pr-2"><input type="text" aria-label="Your city" placeholder="Type your city: Tel Aviv, Miami, Munich…" class="flex-1 min-w-0 bg-transparent text-ink placeholder:text-gray-400 focus:outline-none text-lg"><button type="submit" class="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-brand text-white font-medium h-12 px-6">Go</button></form></div>`;

// Static copy of src/components/proximity/SubscribeBox.jsx (React replaces it).
const subscribeBox = (city) => `<div class="rounded-3xl border border-gray-200 bg-surface p-6 sm:p-7"><p class="font-display text-2xl leading-tight text-ink">Get Proximity ${esc(city.name)} every Thursday</p><p class="mt-2 text-sm text-gray-600 leading-relaxed">The best things to do this week, in your inbox before the weekend. Free, one click to unsubscribe.</p><form class="mt-5 flex flex-col sm:flex-row gap-2.5"><input type="email" required placeholder="you@example.com" aria-label="Email address" class="flex-1 h-12 rounded-full border border-gray-300 bg-paper pl-11 pr-4 text-[15px]"><button type="submit" class="h-12 px-6 rounded-full bg-brand text-white font-medium">Subscribe</button></form></div>`;

// Static copy of src/components/proximity/NewsletterSignup.jsx (React replaces it).
const citySignupForm = (cities) => `<form class="flex flex-col md:flex-row gap-2.5"><select aria-label="Your city" class="h-12 md:w-56 rounded-full border border-gray-300 bg-paper pl-5 pr-10 text-[15px] text-gray-400"><option>Choose your city</option>${cities.map((c) => `<option>${esc(c.name)}</option>`).join('')}</select><input type="email" placeholder="you@example.com" aria-label="Email address" class="flex-1 h-12 rounded-full border border-gray-300 bg-paper pl-11 pr-4 text-[15px]"><button type="submit" class="h-12 px-6 rounded-full bg-brand text-white font-medium">Subscribe</button></form><p class="mt-4 text-sm text-gray-600 underline underline-offset-4">Don't see your city? Request it</p>`;

function indexPage(cities) {
  return shell(`<section class="relative"><div class="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_30%_30%,black_15%,transparent_65%)] pointer-events-none" aria-hidden="true"></div><div class="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 md:pt-24 md:pb-24"><div class="max-w-3xl">${indexHeroHtml()}</div><div class="mt-10">${searchBox()}</div></div></section>
<section class="max-w-6xl mx-auto px-4 sm:px-6 pb-20"><h2 class="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400 mb-5">This week in</h2>${cityGridHtml(cities)}</section>
<section id="subscribe" class="scroll-mt-8 max-w-6xl mx-auto px-4 sm:px-6 pb-20"><div class="rounded-3xl border border-gray-200 bg-surface p-6 sm:p-10">${subscribeIntroHtml()}<div class="mt-7">${citySignupForm(cities)}</div></div></section>
<section class="border-t border-gray-200 bg-surface/60"><div class="max-w-6xl mx-auto px-4 sm:px-6 py-16">${indexHowHtml()}</div></section>`);
}

function cityPage({ city, guide, issues }, cities, latest) {
  return shell(`<article class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 md:pt-20">
<nav class="text-sm text-gray-500 mb-8" aria-label="Breadcrumb"><a href="/proximity" class="hover:text-ink">Proximity</a> <span class="mx-1.5">/</span> <a href="${cityPath(city.slug)}" class="hover:text-ink">${esc(city.name)}</a></nav>
<header>${guideHeroHtml({ city, guide, latest })}</header>
${latest ? shortAnswerHtml(city, guide) : ''}
<div class="mt-10">${subscribeBox(city)}</div>
<div class="mt-16">${guideItemsHtml(guide)}</div>
${latest ? answersHtml(city, guide) : ''}
</article>
<div class="max-w-3xl mx-auto px-4 sm:px-6 mt-16">${waldoPitchHtml(city)}</div>
<div class="max-w-3xl mx-auto px-4 sm:px-6 py-16">${guideFooterHtml({ city, guide, issues, cities })}</div>`);
}

function jsonLd({ city, guide }, url, title, description, latest) {
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Proximity', item: `${SITE}/proximity` },
        { '@type': 'ListItem', position: 2, name: city.name, item: `${SITE}${cityPath(city.slug)}` },
      ],
    },
    {
      '@type': 'Article',
      headline: title.replace(/ – Proximity by Waldo$/, ''),
      description,
      datePublished: guide.created_date,
      dateModified: guide.created_date,
      mainEntityOfPage: url,
      author: { '@type': 'Organization', name: 'Proximity by Waldo', url: `${SITE}/proximity` },
      publisher: { '@type': 'Organization', name: 'Waldo', url: SITE, logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` } },
      publishingPrinciples: `${SITE}/proximity/about`,
      isAccessibleForFree: true,
      contentLocation: { '@type': 'City', name: cityPlace(city) },
    },
    ...guide.items
      .filter((i) => i.start_date && i.venue)
      .map((i) => ({
        '@type': 'Event',
        name: i.title,
        description: i.description,
        startDate: i.start_date,
        endDate: i.end_date || i.start_date,
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        url: i.url,
        location: {
          '@type': 'Place',
          name: i.venue,
          address: { '@type': 'PostalAddress', addressLocality: city.name, addressRegion: city.region || undefined, addressCountry: city.country_code || city.country },
        },
      })),
  ];
  const answers = latest ? guideAnswers(city, guide) : [];
  if (answers.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: answers.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

function page(tpl, { title, description, canonical, body, boot, ld, noindex }) {
  const head = [
    `<title>${esc(title)}</title>`,
    canonical ? `<link rel="canonical" href="${esc(canonical)}" />` : '',
    noindex ? '<meta name="robots" content="noindex" />' : '',
    ld ? `<script type="application/ld+json">${json(ld)}</script>` : '',
  ].filter(Boolean).join('\n    ');
  let html = tpl.replace('<title>Waldo</title>', head);
  if (description) {
    html = html
      .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`)
      .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${esc(description)}" />`);
  }
  html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${esc(title)}" />`);
  if (canonical) html = html.replace('<meta property="og:site_name"', `<meta property="og:url" content="${esc(canonical)}" />\n    <meta property="og:site_name"`);
  const bootScript = boot ? `<script>window.__PROXIMITY__=${json(boot)}</script>` : '';
  return html.replace('<div id="root"></div>', `<div id="root">${body || ''}</div>${bootScript}`);
}

function respond(html, status, cache) {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': cache ? 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400' : 'no-store',
    },
  });
}

export async function GET(request) {
  const url = new URL(request.url);
  const tpl = await getTemplate(url.origin);
  const parts = String(url.searchParams.get('path') || '').split('/').filter(Boolean);
  const [slug, issue] = parts;

  try {
    if (!slug) {
      const { body } = await callFunction('proximityCities');
      const cities = body.cities || [];
      return respond(page(tpl, {
        title: 'Proximity – things to do in your city this week, by Waldo',
        description: 'A weekly, AI-curated guide to the coolest things to do in your city: events, openings, nightlife and more for New York, LA, Miami, Tel Aviv, London, Munich and beyond.',
        canonical: `${SITE}/proximity`,
        body: indexPage(cities),
        boot: { path: '/proximity', cities },
      }), 200, true);
    }

    if (slug === 'about' && parts.length === 1) {
      const { body } = await callFunction('proximityCities');
      const cities = (body.cities || []).filter((c) => c.latest);
      const canonical = `${SITE}/proximity/about`;
      return respond(page(tpl, {
        title: `${ABOUT.title} – Proximity by Waldo`,
        description: ABOUT.description,
        canonical,
        body: shell(`<article class="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-20">${aboutHtml(cities)}</article>`),
        boot: { path: '/proximity/about', cities },
        ld: {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: ABOUT.title,
          description: ABOUT.description,
          url: canonical,
          publisher: { '@type': 'Organization', name: 'Waldo', url: SITE },
        },
      }), 200, true);
    }

    if (slug === 'confirm' || slug === 'unsubscribe' || parts.length > 2 || (issue && !/^\d{4}-\d{2}-\d{2}$/.test(issue))) {
      return respond(page(tpl, { title: 'Proximity by Waldo', noindex: true }), parts.length > 2 ? 404 : 200, false);
    }

    const [guideRes, citiesRes] = await Promise.all([
      callFunction('proximityGuide', issue ? { slug, issue } : { slug }),
      callFunction('proximityCities'),
    ]);
    const data = guideRes.body;
    const cities = citiesRes.body.cities || [];
    const path = cityPath(slug, issue);
    if (guideRes.status === 404) return respond(page(tpl, { title: 'Not found – Proximity by Waldo', noindex: true }), 404, false);
    if (guideRes.status !== 200) throw new Error(`proximityGuide ${guideRes.status}`);

    if (!data.guide) {
      return respond(page(tpl, {
        title: `Things to do in ${data.city.name} this week – Proximity by Waldo`,
        noindex: true,
        boot: { path, guide: data, cities },
      }), 200, false);
    }

    const title = guideTitle(data.city, data.guide, { latest: !issue });
    const description = metaDescription(`${data.guide.headline}. ${data.guide.intro}`);
    // The current week's dated URL shows the same guide as the city page: point it there.
    const isLatest = !issue || data.issues?.[0]?.issue_date === issue;
    const canonical = isLatest ? `${SITE}${cityPath(slug)}` : `${SITE}${path}`;
    return respond(page(tpl, {
      title,
      description,
      canonical,
      body: cityPage(data, cities, !issue),
      boot: { path, guide: data, cities },
      ld: jsonLd(data, canonical, title, description, !issue),
    }), 200, !data.refreshing);
  } catch (err) {
    console.error('proximity page:', err);
    // Fall back to the plain app; it loads the data itself.
    return respond(page(tpl, { title: 'Proximity by Waldo' }), 200, false);
  }
}
