// Proximity helpers shared by the edge functions, the React pages
// (src/pages/proximity/*), the server-rendered SEO pages (api/proximity.js) and
// the newsletter email. Plain JavaScript with no Deno, Node or browser APIs.

export const SECTIONS = [
  { id: 'events', label: "Don't miss", blurb: 'Dated, this-week-only stuff.' },
  { id: 'eat_drink', label: 'Eat & drink', blurb: 'New openings, pop-ups and tables worth booking.' },
  { id: 'nightlife', label: 'After dark', blurb: 'Bars, parties and late shows.' },
  { id: 'arts_culture', label: 'Arts & culture', blurb: 'Exhibitions, gigs, film and talks.' },
  { id: 'outdoors', label: 'Get outside', blurb: 'Walks, swims, rides and open-air things.' },
  { id: 'markets_shopping', label: 'Markets & shopping', blurb: 'Markets, sales and shops with a story.' },
  { id: 'hidden_gem', label: 'Off the radar', blurb: 'The thing your friends haven’t found yet.' },
];
export const SECTION_IDS = SECTIONS.map((s) => s.id);
const SECTION_LABELS = Object.fromEntries(SECTIONS.map((s) => [s.id, s.label]));
export const sectionLabel = (id) => SECTION_LABELS[id] || 'More';

/** Items grouped by section, in SECTIONS order, empty sections left out. */
export function groupItems(items = []) {
  return SECTIONS.map((s) => ({ ...s, items: items.filter((i) => i.category === s.id) })).filter((s) => s.items.length);
}

/** "Tel Aviv" -> "tel-aviv"; "São Paulo" -> "sao-paulo". */
export function slugify(name) {
  return String(name || '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

const DAY = 86400000;
const toDate = (iso) => new Date(`${iso}T00:00:00Z`);
export const toIso = (d) => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => toIso(new Date(toDate(iso).getTime() + n * DAY));

/**
 * The current issue's Thursday (same rule as public.proximity_issue_date in
 * SQL): the Thursday on or before tomorrow (UTC). From Wednesday on, that is
 * the coming Thursday.
 */
export function issueDate(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DAY);
  const back = (d.getUTCDay() - 4 + 7) % 7; // 4 = Thursday
  return toIso(new Date(d.getTime() - back * DAY));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Dec 3–9, 2026", "Dec 28, 2026 – Jan 3, 2027", "Nov 30 – Dec 6, 2026". */
export function formatPeriod(start, end, { year = true } = {}) {
  if (!start) return '';
  const a = toDate(start);
  const b = toDate(end || start);
  const y = (d) => (year ? `, ${d.getUTCFullYear()}` : '');
  const md = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${md(a)}, ${a.getUTCFullYear()} – ${md(b)}${y(b)}`;
  if (a.getUTCMonth() !== b.getUTCMonth()) return `${md(a)} – ${md(b)}${y(b)}`;
  if (a.getUTCDate() === b.getUTCDate()) return `${md(a)}${y(a)}`;
  return `${md(a)}–${b.getUTCDate()}${y(b)}`;
}

/** "Thursday, December 3, 2026" style, for prompts. */
export function longDate(iso) {
  return toDate(iso).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export const shortWeekday = (iso) => WEEKDAYS[toDate(iso).getUTCDay()];

/** "Tel Aviv, Israel" / "Austin, Texas". */
export function cityPlace(city) {
  if (!city) return '';
  const second = city.country_code === 'US' ? city.region || city.country : city.country;
  return second && second !== city.name ? `${city.name}, ${second}` : city.name;
}

export const cityPath = (slug, issue) => `/proximity/${slug}${issue ? `/${issue}` : ''}`;

/** Page <title> for a guide (the main SEO phrase is "things to do in <city> this week"). */
export function guideTitle(city, guide, { latest = true } = {}) {
  const when = guide ? formatPeriod(guide.period_start, guide.period_end, { year: !latest }) : '';
  const lead = latest ? `Things to do in ${city.name} this week` : `Things to do in ${city.name}`;
  return `${lead}${when ? ` (${when})` : ''} – Proximity by Waldo`;
}

/** One-line meta description: the intro, cut at a word near 155 characters. */
export function metaDescription(text, max = 155) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, s.lastIndexOf(' ', max - 1)).replace(/[,;:.\s]+$/, '')}…`;
}

/** Host name for "via ..." credits: "www.secrettelaviv.com" -> "secrettelaviv.com". */
export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Sign-up link with campaign tags, so Waldo can tell which city guide sent someone. */
export function waldoSignupUrl(siteUrl, slug, medium) {
  const site = String(siteUrl || '').replace(/\/$/, '');
  return `${site}/login?mode=signup&utm_source=proximity&utm_medium=${medium}&utm_campaign=${encodeURIComponent(slug)}`;
}

// ---------------------------------------------------------------------------
// Quick answers: plain question-and-answer pairs built from a guide's picks.
// Shown at the top and bottom of each guide page and published as FAQPage
// structured data, so search engines and AI answer engines can quote them.
// ---------------------------------------------------------------------------

const WEEKEND_DAYS = new Set([5, 6, 0]); // Fri, Sat, Sun

/** Dates (YYYY-MM-DD) in the guide's window that fall on Fri/Sat/Sun. */
function weekendDates(guide) {
  const out = [];
  for (let d = guide.period_start; d && d <= guide.period_end; d = addDays(d, 1)) {
    if (WEEKEND_DAYS.has(toDate(d).getUTCDay())) out.push(d);
  }
  return out;
}

const onAny = (item, dates) => {
  if (!item.start_date) return false;
  const end = item.end_date || item.start_date;
  return dates.some((d) => d >= item.start_date && d <= end);
};

/** "Title (Fri Dec 4, Venue)" */
function mention(item) {
  const detail = [item.when, item.venue].filter(Boolean).join(', ');
  return detail ? `${item.title} (${detail})` : item.title;
}

/** "a, b and c" */
function listOf(parts) {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** [{q, a}] for a guide; questions with nothing to say are left out. */
export function guideAnswers(city, guide) {
  const items = guide.items || [];
  const name = city.name;
  const period = formatPeriod(guide.period_start, guide.period_end);
  const answers = [];

  const weekend = weekendDates(guide);
  const weekendPicks = items.filter((i) => onAny(i, weekend))
    .sort((a, b) => a.start_date.localeCompare(b.start_date)).slice(0, 4);
  if (weekendPicks.length) {
    answers.push({
      q: `What's on in ${name} this weekend?`,
      a: `This weekend in ${name}: ${listOf(weekendPicks.map(mention))}.`,
    });
  }

  const top = items.filter((i) => i.category === 'events').concat(items.filter((i) => i.category !== 'events')).slice(0, 5);
  if (top.length) {
    answers.push({
      q: `What are the best things to do in ${name} this week?`,
      a: `Our picks for ${period}: ${listOf(top.map(mention))}. The full guide has ${items.length} picks across food, nightlife, culture and the outdoors.`,
    });
  }

  const free = items.filter((i) => /free/i.test(i.price || '')).slice(0, 4);
  if (free.length) {
    answers.push({
      q: `What are free things to do in ${name} this week?`,
      a: `Free this week: ${listOf(free.map(mention))}.`,
    });
  }

  const night = items.filter((i) => i.category === 'nightlife').slice(0, 3);
  if (night.length) {
    answers.push({ q: `Where to go out in ${name} this week?`, a: `For a night out: ${listOf(night.map(mention))}.` });
  }

  const food = items.filter((i) => i.category === 'eat_drink').slice(0, 3);
  if (food.length) {
    answers.push({ q: `Where to eat and drink in ${name} this week?`, a: `Worth booking or queueing for: ${listOf(food.map(mention))}.` });
  }

  return answers;
}
