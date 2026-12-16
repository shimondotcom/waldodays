// What the Days page shows: where you are today and days per country so far
// this year. The iPhone app's native Days tab works this out the same way
// (mobile/src/days.js on the ios-app branch); keep the two in step.
import { assignDays, addDays, localToday } from '@/lib/dayAssignments';
import { regionFor } from '@/lib/regions';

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

  // Days per country so far this year (planned days not included).
  const counts = new Map();
  let assumedDays = 0;
  for (let d = `${year}-01-01`; d <= today; d = addDays(d, 1)) {
    const day = days.get(d);
    if (!day?.loc) continue;
    const code = regionFor(day.loc, 'global');
    const row = counts.get(code) || { code, name: day.loc.country || code, days: 0 };
    row.days += 1;
    counts.set(code, row);
    if (day.assumed) assumedDays += 1;
  }
  const countries = [...counts.values()].sort((a, b) => b.days - a.days);

  return { today, year, here, countries, assumedDays };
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
