// Residency and tax day-count rules, worked out from the days in assignDays().
//
// Each rule answers "where do I stand?" for one test: the days counted so far,
// the days your planned trips add, how many days are left before the line and,
// where it makes sense, the last day you can stay. No I/O, so it is tested by
// node scripts/test-residency-rules.mjs.
//
// Two ways of counting a day, because the rules differ:
// - `present`: any part of the day counts (Israel's tests, the US substantial
//   presence test, Schengen). A day you travel counts for both places. assignDays
//   gives a travel day to where you arrive, so the place you left is found from
//   the day before.
// - `fullDay`: only a whole day abroad counts (the FEIE physical presence test).
//   The day you arrive from the US is not a full day, and the day you fly to the
//   US is assigned to the US, so it isn't either.
//
// Unknown days (before your first trip, or after your last planned one) never
// count. Days filled in where you last were (`assumed`) do count, and the result
// says how many there were, so the user knows to check them.
//
// These are estimates for planning, not tax advice: the UI says so.

import { addDays } from './dayAssignments.js';
import { regionFor } from './regions.js';

const SCHENGEN = new Set([
  'AT', 'BE', 'BG', 'HR', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IT', 'LV', 'LI',
  'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH',
]);

const isUS = (r) => r === 'US' || r?.startsWith('US-');

export const RULES = [
  {
    id: 'il-183',
    label: 'Israel: 183 days',
    short: 'Days in Israel this tax year',
    about: '183 or more days in Israel in a tax year (January to December) and you are presumed an Israeli tax resident.',
    countries: ['IL'],
  },
  {
    id: 'il-425',
    label: 'Israel: 30 + 425 days',
    short: 'Days in Israel over three tax years',
    about: '30 or more days in Israel this year, and 425 or more over this year and the two before, and you are presumed an Israeli tax resident.',
    countries: ['IL'],
  },
  {
    id: 'feie-330',
    label: 'FEIE: 330 full days abroad',
    short: 'Full days outside the US in 12 months',
    about: 'US citizens abroad can exclude foreign earned income with 330 full days outside the US in any 12-month period. Travel days to and from the US don\'t count.',
    countries: ['US'],
  },
  {
    id: 'us-spt',
    label: 'US substantial presence',
    short: 'Weighted days in the US',
    about: 'For people who aren\'t US citizens or green card holders: 31+ days this year, and this year\'s days plus a third of last year\'s and a sixth of the year before reach 183.',
    countries: ['US'],
  },
  {
    id: 'schengen-90-180',
    label: 'Schengen: 90 in 180',
    short: 'Days in the Schengen area in the last 180',
    about: 'Visitors can spend at most 90 days in any 180 in the Schengen area. Entry and exit days both count.',
    countries: [...SCHENGEN],
  },
];

export const ruleById = (id) => RULES.find((r) => r.id === id);

/** The rules worth showing someone by default, from the countries in their days. */
export function suggestRules(days) {
  const seen = new Set();
  for (const { loc } of days.values()) if (loc) seen.add(regionFor(loc, 'global'));
  const ids = [];
  if (seen.has('IL')) ids.push('il-183', 'il-425');
  if (seen.has('US') && [...seen].some((r) => r !== 'US' && r !== 'NA')) ids.push('feie-330');
  if ([...seen].some((r) => SCHENGEN.has(r))) ids.push('schengen-90-180');
  return ids;
}

// Helpers over the day map. Regions are cached per map, since the rolling
// windows look at each day hundreds of times.
const regionCache = new WeakMap();
function regionOn(days, d) {
  let cache = regionCache.get(days);
  if (!cache) regionCache.set(days, (cache = new Map()));
  if (!cache.has(d)) {
    const day = days.get(d);
    cache.set(d, day?.loc ? regionFor(day.loc, 'global') : null);
  }
  return cache.get(d);
}

function presentIn(days, d, test) {
  const here = regionOn(days, d);
  if (here && test(here)) return true;
  const before = regionOn(days, addDays(d, -1));
  return !!(here && before && test(before)); // left there today
}

function fullDayAbroad(days, d) {
  const here = regionOn(days, d);
  const before = regionOn(days, addDays(d, -1));
  return !!here && here !== 'NA' && !isUS(here) && !!before && before !== 'NA' && !isUS(before);
}

// Counts days from `from` to `to` that pass `test`, split into past and planned.
function tally(days, from, to, test) {
  let past = 0;
  let planned = 0;
  let assumed = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!test(d)) continue;
    const day = days.get(d);
    if (day?.planned) planned++;
    else past++;
    if (day?.assumed && !day?.planned) assumed++;
  }
  return { past, planned, assumed };
}

const yearOf = (d) => Number(d.slice(0, 4));

/**
 * Works out one rule.
 * @param {string} id a rule id from RULES
 * @param {Map} days from assignDays(locations, today, { until })
 * @param {string} today 'YYYY-MM-DD'
 * @returns {{id, label, used, planned, limit, left, assumed, met, note, say, lastSafeDay?, window?}}
 *   used: days counted up to today; planned: days your planned trips add;
 *   limit: the line; left: days you can still add before reaching it (may be negative);
 *   met: whether the test is met on what's known (past + planned);
 *   note: where that leaves you, in English; say: the same as { text, vars }, for t().
 */
export function evaluateRule(id, days, today) {
  const { say, ...result } = evaluate(id, days, today);
  return { ...result, say, note: say.text.replace(/\{(\w+)\}/g, (_, k) => say.vars[k]) };
}

const msg = (text, vars = {}) => ({ text, vars });

function evaluate(id, days, today) {
  const rule = ruleById(id);
  if (!rule) throw new Error(`Unknown rule ${id}`);
  const year = yearOf(today);
  const inIL = (d) => presentIn(days, d, (r) => r === 'IL');
  const base = { id, label: rule.label, short: rule.short, about: rule.about };

  if (id === 'il-183') {
    const t = tally(days, `${year}-01-01`, `${year}-12-31`, inIL);
    const limit = 183;
    const total = t.past + t.planned;
    return { ...base, used: t.past, planned: t.planned, assumed: t.assumed, limit, left: limit - 1 - total, met: total >= limit,
      say: total >= limit ? msg('Presumed resident this year') : msg('{days} more days in Israel this year stays under 183', { days: limit - 1 - total }) };
  }

  if (id === 'il-425') {
    const thisYear = tally(days, `${year}-01-01`, `${year}-12-31`, inIL);
    const prior = tally(days, `${year - 2}-01-01`, `${year - 1}-12-31`, inIL);
    const total = thisYear.past + thisYear.planned + prior.past;
    const thisTotal = thisYear.past + thisYear.planned;
    const limit = 425;
    const met = thisTotal >= 30 && total >= limit;
    let say;
    if (met) say = msg('Presumed resident this year');
    else if (thisTotal < 30) say = msg('Under 30 days this year ({days}), so this test isn\'t met', { days: thisTotal });
    else say = msg('{days} more days in Israel this year stays under 425', { days: limit - 1 - total });
    return { ...base, used: thisYear.past + prior.past, planned: thisYear.planned, assumed: thisYear.assumed + prior.assumed,
      limit, left: limit - 1 - total, met, say, breakdown: { thisYear: thisTotal, priorYears: prior.past } };
  }

  if (id === 'us-spt') {
    const us = (d) => presentIn(days, d, isUS);
    const y0 = tally(days, `${year}-01-01`, `${year}-12-31`, us);
    const y1 = tally(days, `${year - 1}-01-01`, `${year - 1}-12-31`, us).past;
    const y2 = tally(days, `${year - 2}-01-01`, `${year - 2}-12-31`, us).past;
    const thisTotal = y0.past + y0.planned;
    const weighted = thisTotal + Math.floor(y1 / 3) + Math.floor(y2 / 6);
    const limit = 183;
    const met = thisTotal >= 31 && weighted >= limit;
    return { ...base, used: y0.past + Math.floor(y1 / 3) + Math.floor(y2 / 6), planned: y0.planned, assumed: y0.assumed, limit,
      left: limit - 1 - weighted, met,
      say: met ? msg('Substantial presence met this year') : msg('{days} more days in the US this year stays under the test', { days: limit - 1 - weighted }),
      breakdown: { thisYear: thisTotal, lastYear: y1, yearBefore: y2 } };
  }

  if (id === 'schengen-90-180') {
    const inS = (d) => presentIn(days, d, (r) => SCHENGEN.has(r));
    const t = tally(days, addDays(today, -179), today, inS);
    const limit = 90;
    // Last safe day: if you stayed in Schengen from today on, the last day before any 180-day window passes 90.
    let lastSafeDay = null;
    const stays = (d) => d >= today || inS(d);
    for (let end = today; end <= addDays(today, 180); end = addDays(end, 1)) {
      const w = tally(days, addDays(end, -179), end, stays);
      const used = w.past + w.planned;
      if (used > limit) { lastSafeDay = addDays(end, -1); break; }
    }
    // Planned trips: the worst 180-day window ahead.
    let worst = t.past;
    let worstEnd = today;
    for (let end = addDays(today, 1); end <= addDays(today, 365); end = addDays(end, 1)) {
      if (!days.has(end)) break;
      const w = tally(days, addDays(end, -179), end, inS);
      if (w.past + w.planned > worst) { worst = w.past + w.planned; worstEnd = end; }
    }
    return { ...base, used: t.past, planned: worst - t.past, assumed: t.assumed, limit, left: limit - t.past, met: worst > limit,
      lastSafeDay, window: { from: addDays(worstEnd, -179), to: worstEnd },
      say: worst > limit ? msg('Your plans go over 90 days in the 180 ending {date}', { date: worstEnd }) : msg('{days} days left right now', { days: limit - t.past }) };
  }

  if (id === 'feie-330') {
    // The 12 months ending today, and the best 12 months found (past and planned).
    const windowFor = (end) => {
      const start = addDays(shiftYear(end, -1), 1);
      return { from: start, to: end, ...tally(days, start, end, (d) => fullDayAbroad(days, d)) };
    };
    const current = windowFor(today);
    let best = current;
    const lastKnown = [...days.keys()].pop();
    for (let end = addDays(today, -365); end <= (lastKnown > today ? lastKnown : today); end = addDays(end, 1)) {
      const w = windowFor(end);
      if (w.past + w.planned > best.past + best.planned) best = w;
    }
    const limit = 330;
    const length = dayCount(current.from, current.to);
    const nonQualifying = length - current.past;
    const allowance = length - limit;
    const bestTotal = best.past + best.planned;
    return { ...base, used: current.past, planned: 0, assumed: current.assumed, limit, left: allowance - nonQualifying,
      met: bestTotal >= limit, window: { from: best.from, to: best.to, days: bestTotal },
      say: bestTotal >= limit
        ? msg('Met: {days} full days abroad from {from} to {to}', { days: bestTotal, from: best.from, to: best.to })
        : msg('Best 12 months so far: {days} full days abroad ({from} to {to})', { days: bestTotal, from: best.from, to: best.to }),
      breakdown: { usOrTravelDays: nonQualifying, allowance } };
  }

  throw new Error(`Rule ${id} has no evaluator`);
}

function shiftYear(d, n) {
  const [y, m, day] = d.split('-').map(Number);
  // Feb 29 shifts to Feb 28.
  const target = new Date(Date.UTC(y + n, m - 1, day));
  if (target.getUTCMonth() !== m - 1) target.setUTCDate(0);
  return target.toISOString().slice(0, 10);
}

function dayCount(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
}

/** Where a rule leaves you, in the translator's language (see translate.js). */
export function ruleNote({ say, note }, { t, formatDate }) {
  if (!say) return note || '';
  const vars = Object.entries(say.vars || {}).map(([k, v]) => [k, /^\d{4}-\d\d-\d\d$/.test(v) ? formatDate(v, 'date', 'UTC') : v]);
  return t(say.text, Object.fromEntries(vars));
}
