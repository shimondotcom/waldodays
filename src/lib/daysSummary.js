// What the Dashboard shows: the city people see you in and days per country so
// far this year. The iPhone app's native Dashboard tab works this out the same way
// (mobile/src/days.js on the ios-app branch); keep the two in step.
import { assignDays, addDays, localToday } from '@/lib/dayAssignments';
import { regionFor } from '@/lib/regions';
import { placeCountry, t } from '@/lib/i18n';

export function flagOf(code) {
  if (!code || code.length !== 2) return '🌍';
  return String.fromCodePoint(...[...code.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function daysSummary(locations, today = localToday()) {
  const year = Number(today.slice(0, 4));
  const days = assignDays(locations || [], today);

  const now = days.get(today) || null;
  const here = now?.loc
    ? {
        city: now.loc.city,
        country: now.loc.country,
        code: regionFor(now.loc, 'global'),
        assumed: !!now.assumed,
        since: stayStart(days, today),
      }
    : null;

  return { today, year, here, days, firstYear: firstYear(days, year) };
}

// The city people see: the same choice as currentPlace() on the server
// (signature, profile): today's confirmed stay, else the most recent past one.
// Calendar trips still waiting for review don't count.
export function currentPlace(locations, today = localToday()) {
  const confirmed = (locations || []).filter((e) => !e.needs_review && e.start_date && e.source !== 'iphone_photos');
  const current = confirmed
    .filter((e) => e.start_date <= today && (!e.end_date || e.end_date >= today))
    .sort((a, b) => (b.start_date > a.start_date ? 1 : -1))[0];
  const last = confirmed
    .filter((e) => e.end_date && e.end_date < today)
    .sort((a, b) => (b.end_date > a.end_date ? 1 : -1))[0];
  return { place: current || last || null, isCurrent: !!current };
}

// The Dashboard's city card. `summary` is daysSummary()'s result. `since` is
// when the current stay in that country began; `waiting` is today's calendar
// trip when it's for another city and people don't see it until you confirm it.
export function cityCard(locations, summary) {
  const { place, isCurrent } = currentPlace(locations, summary.today);
  const code = place ? regionFor(place, 'global') : null;
  const { here } = summary;
  const since = isCurrent && here?.code === code && here.since !== summary.today ? here.since : null;
  const today = summary.days.get(summary.today)?.loc;
  const waiting = today?.needs_review && today.city !== place?.city ? today : null;
  return { place, isCurrent, code, since, waiting };
}

// The first day of the stay that includes today (same country, going back).
function stayStart(days, today) {
  const code = (d) => {
    const day = days.get(d);
    return day?.loc ? regionFor(day.loc, 'global') : null;
  };
  const here = code(today);
  let d = today;
  for (let i = 0; i < 3660; i++) {
    const prev = addDays(d, -1);
    if (code(prev) !== here) break;
    d = prev;
  }
  return d;
}

function firstYear(days, year) {
  let min = year;
  for (const d of days.keys()) { const y = Number(d.slice(0, 4)); if (y < min) min = y; }
  return min;
}

// Days per place between two dates (inclusive; logged and assumed days, no
// planned ones): countries, or US states in the 'us' view, with time outside
// the US as one row, and days with nothing logged as a last row. The iPhone app counts the same way.
export function placeCounts(days, start, end, view = 'global') {
  const counts = new Map();
  let assumedDays = 0;
  let unlogged = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const day = days.get(d);
    if (day?.planned) continue;
    if (!day?.loc) { unlogged += 1; continue; }
    let code = regionFor(day.loc, view);
    let name = placeCountry(day.loc) || code;
    if (view === 'us') {
      if (code.startsWith('US-')) name = code === 'US-Unknown' ? t('US, state unknown') : t(day.loc.state || code.slice(3));
      else { code = 'OUT'; name = t('Outside the US'); }
    }
    const row = counts.get(code) || { code, name, days: 0 };
    row.days += 1;
    counts.set(code, row);
    if (day.assumed) assumedDays += 1;
  }
  const rows = [...counts.values()].sort((x, y) => (x.code === 'OUT') - (y.code === 'OUT') || y.days - x.days);
  // Days with nothing logged are shown as such, never given to a country.
  if (unlogged > 0) rows.push({ code: 'NONE', name: t('Not logged'), days: unlogged });
  return { rows, assumedDays };
}
