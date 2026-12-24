// Which logged place each day belongs to, for the per-country day counts.
//
// Logged trips come first: when two overlap, the one that started later wins.
// A stay you confirmed from your photos (the iPhone app's photo check) wins over
// both, since you were asked about those very days.
// A short gap with no trip (up to MAX_ASSUMED_GAP days) is counted where you
// last were (you were in Jerusalem on Friday and logged nothing for the
// weekend, so you were most likely still there) and marked `assumed`. A longer
// gap means nothing was logged, not that you stayed put: those days, and days
// before your first trip, stay unaccounted (no entry in the map). Counts stop at today, so a gap only ever fills up to
// today; a trip later on stays where you put it.
//
// With `until` (a date after today), planned trips up to `until` are included
// too, marked `planned`. Gaps between planned trips fill the same way, but
// nothing is assumed after the last planned trip: a forecast only counts what
// you've actually put in your calendar.
//
// Dates are 'YYYY-MM-DD' strings throughout, worked out in UTC so that a day
// never shifts with the browser's time zone.

const DAY = 86400000;

// The longest run of unlogged days that is filled in from the day before.
export const MAX_ASSUMED_GAP = 7;
const fromPhotos = (l) => (l.source === 'iphone_photos' ? 1 : 0);
const toTime = (d) => Date.parse(`${d}T00:00:00Z`);
const toDate = (t) => new Date(t).toISOString().slice(0, 10);

export function addDays(date, n) {
  return toDate(toTime(date) + n * DAY);
}

export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * @param {Array<{start_date: string, end_date?: string|null}>} locations
 * @param {string} today 'YYYY-MM-DD'
 * @param {{until?: string}} [options] include planned trips up to this date
 * @returns {Map<string, {loc: object, assumed: boolean, planned?: boolean}>} every day from your
 *   first trip to today (or to the last planned day before `until`)
 */
export function assignDays(locations, today, { until } = {}) {
  const horizon = until && until > today ? until : today;
  const logged = new Map();
  const byNewest = (locations || [])
    .filter((l) => l?.start_date && l.start_date.slice(0, 10) <= horizon)
    .sort((a, b) => fromPhotos(b) - fromPhotos(a) || b.start_date.localeCompare(a.start_date));

  for (const loc of byNewest) {
    const start = loc.start_date.slice(0, 10);
    const rawEnd = loc.end_date ? loc.end_date.slice(0, 10) : (start > today ? start : today); // no end: still there
    const end = rawEnd > horizon ? horizon : rawEnd;
    for (let t = toTime(start); t <= toTime(end); t += DAY) {
      const d = toDate(t);
      if (!logged.has(d)) logged.set(d, loc);
    }
  }
  if (!logged.size) return new Map();

  const sorted = [...logged.keys()].sort();
  const first = sorted[0];
  const lastDay = sorted[sorted.length - 1] > today ? sorted[sorted.length - 1] : today;
  const days = new Map();
  let last = null;
  let gap = [];
  const fillGap = () => {
    if (last && gap.length <= MAX_ASSUMED_GAP) {
      for (const g of gap) days.set(g, { loc: last, assumed: true, ...(g > today ? { planned: true } : {}) });
    }
    gap = [];
  };
  for (let t = toTime(first); t <= toTime(lastDay); t += DAY) {
    const d = toDate(t);
    const loc = logged.get(d);
    if (loc) {
      fillGap();
      last = loc;
      days.set(d, { loc, assumed: false, ...(d > today ? { planned: true } : {}) });
    } else {
      gap.push(d);
    }
  }
  fillGap();
  // In date order (gap days were added after the day that ended the gap).
  return new Map([...days].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}
