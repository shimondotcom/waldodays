// The tools the Waldo MCP server offers to AI assistants. Everything here is
// read-only and pure: index.ts loads the data (WaldoData) and passes it in, so
// these functions can be tested without a database.
//
// Privacy rules (same as the website's friends map):
//  - The owner's private trips are never listed. Day counts per country do
//    include them, because a residency count that skips days is wrong; they
//    show up only as a number of days per country.
//  - People: the owner's own contacts who shared a home base, and Waldo users
//    who added the owner as a connection, with their non-private trips.

export type Trip = {
  city: string; state?: string | null; country: string; country_code?: string | null;
  start_date: string; end_date: string; visibility?: string | null;
};
export type Person = {
  name: string;
  home?: { city: string; state?: string | null; country?: string | null } | null;
  trips?: Trip[];
};
export type WaldoData = {
  user: { name: string; timezone?: string | null; home_city?: string | null; home_country?: string | null; profile_url?: string | null };
  trips: Trip[];          // all of the owner's trips, private included
  people: Person[];       // already limited to what the owner may see
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date (YYYY-MM-DD) in the given IANA time zone, falling back to UTC. */
export function todayIn(timezone?: string | null, now = new Date()): string {
  try {
    if (timezone) return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now);
  } catch { /* unknown zone */ }
  return now.toISOString().slice(0, 10);
}

const dayMs = 86400000;
const toDay = (d: string) => Date.parse(`${d}T00:00:00Z`) / dayMs;
const fromDay = (n: number) => new Date(n * dayMs).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => toDay(b) - toDay(a);

const norm = (s?: string | null) =>
  String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const placeMatches = (value?: string | null, query?: string | null) => {
  const a = norm(value), b = norm(query);
  if (!a || !b) return false;
  return a === b || (b.length >= 3 && (a.includes(b) || b.includes(a)));
};

const visible = (t: Trip) => t.visibility !== 'private';

const tripOut = (t: Trip, today: string) => ({
  city: t.city,
  ...(t.state ? { state: t.state } : {}),
  country: t.country,
  ...(t.country_code ? { country_code: t.country_code } : {}),
  start_date: t.start_date,
  end_date: t.end_date,
  nights: Math.max(0, daysBetween(t.start_date, t.end_date)),
  status: t.end_date < today ? 'past' : t.start_date > today ? 'upcoming' : 'current',
});

// ---------------------------------------------------------------------------

export const TOOLS = [
  {
    name: 'get_current_location',
    title: 'Where the user is now',
    description:
      "Returns the city the user is in today according to their Waldo travel journal (city-level, entered by the user, never GPS), how long they're staying, their next trip, their home base and time zone. Use it whenever the user's location, local time, or 'here' matters.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_trips',
    title: "The user's trips",
    description:
      "Lists trips from the user's Waldo journal: city, country and dates. Use 'upcoming' to plan around future travel, 'past' for history. Private trips are not included.",
    inputSchema: {
      type: 'object',
      properties: {
        when: { type: 'string', enum: ['upcoming', 'past', 'all'], default: 'upcoming', description: "'upcoming' includes the current trip." },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'find_people',
    title: 'Who is where',
    description:
      "Finds the user's Waldo connections in a city or country: friends who live there (home base) and friends who are travelling there during the given dates. Leave city and country empty to list where everyone is. Use it for 'who do I know in Lisbon?' or 'who will be in London next week?'.",
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name, e.g. "Lisbon".' },
        country: { type: 'string', description: 'Country name, e.g. "Portugal".' },
        from_date: { type: 'string', description: 'YYYY-MM-DD. Defaults to today.' },
        to_date: { type: 'string', description: 'YYYY-MM-DD. Defaults to from_date.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_days_by_country',
    title: 'Days spent per country',
    description:
      "Counts how many days the user spent in each country, from their Waldo journal, the same way as Waldo's Calendar tab: each calendar day of a trip counts once (a travel day counts for the newer trip), up to today. Useful for tax residency (e.g. 183-day rules) and visa limits. Days with no trip are reported as unaccounted.",
    inputSchema: {
      type: 'object',
      properties: {
        period: {
          type: 'string',
          enum: ['this_year', 'last_year', 'last_183_days', 'last_365_days'],
          default: 'this_year',
        },
        year: { type: 'integer', description: 'A specific calendar year, e.g. 2025. Overrides period.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export class ToolError extends Error {}

// deno-lint-ignore no-explicit-any
export function callTool(name: string, args: Record<string, any>, data: WaldoData, now = new Date()) {
  const today = todayIn(data.user.timezone, now);
  switch (name) {
    case 'get_current_location': return currentLocation(data, today);
    case 'list_trips': return listTrips(data, today, args);
    case 'find_people': return findPeople(data, today, args);
    case 'get_days_by_country': return daysByCountry(data, today, args);
    default: throw new ToolError(`Unknown tool: ${name}`);
  }
}

function currentLocation(data: WaldoData, today: string) {
  const trips = data.trips.filter(visible);
  // Several trips can include today (a travel day): the one that started last wins.
  const current = trips
    .filter((t) => t.start_date <= today && t.end_date >= today)
    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const next = trips
    .filter((t) => t.start_date > today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const last = trips
    .filter((t) => t.end_date < today)
    .sort((a, b) => b.end_date.localeCompare(a.end_date))[0];
  const home = data.user.home_city ? { city: data.user.home_city, country: data.user.home_country || null } : null;

  return {
    today,
    timezone: data.user.timezone || null,
    status: current ? 'on_a_trip' : 'no_trip_logged_for_today',
    current_stay: current ? { ...tripOut(current, today), days_left: daysBetween(today, current.end_date) } : null,
    next_trip: next ? { ...tripOut(next, today), starts_in_days: daysBetween(today, next.start_date) } : null,
    last_trip: current ? undefined : last ? tripOut(last, today) : null,
    home_base: home,
    note: current
      ? undefined
      : 'No trip covers today. The user may be at their home base or may not have logged where they are; ask if it matters.',
  };
}

// deno-lint-ignore no-explicit-any
function listTrips(data: WaldoData, today: string, args: Record<string, any>) {
  const when = ['upcoming', 'past', 'all'].includes(args.when) ? args.when : 'upcoming';
  const limit = Math.min(50, Math.max(1, Number.parseInt(args.limit, 10) || 10));
  let trips = data.trips.filter(visible);
  if (when === 'upcoming') {
    trips = trips.filter((t) => t.end_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date));
  } else if (when === 'past') {
    trips = trips.filter((t) => t.end_date < today).sort((a, b) => b.start_date.localeCompare(a.start_date));
  } else {
    trips = [...trips].sort((a, b) => b.start_date.localeCompare(a.start_date));
  }
  return { today, when, count: Math.min(trips.length, limit), total: trips.length, trips: trips.slice(0, limit).map((t) => tripOut(t, today)) };
}

// deno-lint-ignore no-explicit-any
function findPeople(data: WaldoData, today: string, args: Record<string, any>) {
  const from = ISO_DATE.test(args.from_date || '') ? args.from_date : today;
  const to = ISO_DATE.test(args.to_date || '') ? args.to_date : from;
  if (to < from) throw new ToolError('to_date must be on or after from_date.');
  const city = (args.city || '').trim();
  const country = (args.country || '').trim();
  const filtered = Boolean(city || country);
  const inPlace = (p: { city?: string | null; country?: string | null }) =>
    (!city || placeMatches(p.city, city)) && (!country || placeMatches(p.country, country));

  const results: Record<string, unknown>[] = [];
  for (const person of data.people) {
    const trips = (person.trips || [])
      .filter(visible)
      .filter((t) => t.start_date <= to && t.end_date >= from)
      .filter((t) => !filtered || inPlace(t))
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    for (const t of trips) {
      results.push({ name: person.name, kind: 'travelling', ...tripOut(t, today) });
    }
    if (person.home?.city && (!filtered || inPlace(person.home))) {
      results.push({ name: person.name, kind: 'lives_there', city: person.home.city, ...(person.home.state ? { state: person.home.state } : {}), country: person.home.country || null });
    }
  }
  return {
    query: { city: city || null, country: country || null, from_date: from, to_date: to },
    count: results.length,
    people: results,
    note: results.length ? undefined : "No connections found. Waldo only knows friends who shared a home base or who share their trips with the user.",
  };
}

// deno-lint-ignore no-explicit-any
function daysByCountry(data: WaldoData, today: string, args: Record<string, any>) {
  const year = Number.isInteger(args.year) ? args.year : null;
  const thisYear = Number(today.slice(0, 4));
  let start: string, end: string, label: string;
  if (year) {
    start = `${year}-01-01`; end = `${year}-12-31`; label = String(year);
  } else if (args.period === 'last_year') {
    start = `${thisYear - 1}-01-01`; end = `${thisYear - 1}-12-31`; label = String(thisYear - 1);
  } else if (args.period === 'last_183_days' || args.period === 'last_365_days') {
    const n = args.period === 'last_183_days' ? 183 : 365;
    start = fromDay(toDay(today) - (n - 1)); end = today; label = `last ${n} days`;
  } else {
    start = `${thisYear}-01-01`; end = `${thisYear}-12-31`; label = String(thisYear);
  }
  if (start > today) {
    return { period: label, from_date: start, to_date: end, counted_through: null, countries: [], note: 'This period has not started yet.' };
  }
  const countedThrough = end < today ? end : today;

  // Newest trip first, so on a travel day the trip that started later wins.
  const byStart = [...data.trips].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const dayCountry = new Map<number, string>();
  const names = new Map<string, { country: string; country_code: string | null }>();
  const lo = toDay(start), hi = toDay(countedThrough);
  for (const t of byStart) {
    if (!ISO_DATE.test(t.start_date)) continue;
    const s = Math.max(toDay(t.start_date), lo);
    const e = Math.min(toDay(ISO_DATE.test(t.end_date) ? t.end_date : countedThrough), hi);
    const key = (t.country_code || t.country || '').toUpperCase();
    if (!key) continue;
    if (!names.has(key)) names.set(key, { country: t.country, country_code: t.country_code || null });
    for (let d = s; d <= e; d++) if (!dayCountry.has(d)) dayCountry.set(d, key);
  }
  const counts = new Map<string, number>();
  for (const key of dayCountry.values()) counts.set(key, (counts.get(key) || 0) + 1);
  const totalDays = hi - lo + 1;
  return {
    period: label,
    from_date: start,
    to_date: end,
    counted_through: countedThrough,
    total_days: totalDays,
    countries: [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, days]) => ({ ...names.get(key), days })),
    unaccounted_days: totalDays - dayCountry.size,
    note: 'Based only on trips the user logged in Waldo. Rules differ by country (some count arrival or departure days differently); treat this as a record, not tax or legal advice.',
  };
}
