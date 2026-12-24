// A day-by-day record of where you were, for an accountant, a tax return or a
// visa application: one row per day with the place, where that came from, and
// whether it was logged, filled in (assumed) or is still planned.
//
// No I/O here; tested by node scripts/test-day-record.mjs. dayRecordPdf.js draws
// the same record as a PDF, with days in a row in one place as a single stay.

import { addDays, assignDays } from './dayAssignments.js';
import { regionFor } from './regions.js';

const SOURCE_LABELS = {
  google_calendar: 'Google Calendar',
  iphone: 'Phone check-in',
  phone: 'Phone check-in',
  iphone_photos: 'iPhone photos',
};

export const sourceLabel = (loc) => SOURCE_LABELS[loc?.source] || 'Added by hand';

export const BASIS = {
  logged: 'Logged',
  assumed: 'Assumed (no trip that day, counted where you last were)',
  planned: 'Planned',
  unknown: 'Unknown',
};

/**
 * @param {object[]} locations location_events rows
 * @param {string} today 'YYYY-MM-DD'
 * @param {{from: string, to: string}} period inclusive
 * @param {Array<{date: string, region: string}>} [photoDays] days a photo backs up (the iPhone
 *   app's photo check), noted in the source
 * @returns {{date, country, countryCode, state, city, source, basis}[]} one row per day
 */
export function buildDayRecord(locations, today, { from, to }, photoDays = []) {
  const days = assignDays(locations || [], today, { until: to });
  const photos = new Set(photoDays.map((p) => `${p.date} ${p.region}`));
  const rows = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const day = days.get(d);
    if (!day?.loc) {
      rows.push({ date: d, country: '', countryCode: '', state: '', city: '', source: '', basis: BASIS.unknown });
      continue;
    }
    const { loc } = day;
    const code = regionFor(loc, 'global');
    const usRegion = code === 'US' ? regionFor(loc, 'us') : '';
    const backedUp = photos.has(`${d} ${code}`) || photos.has(`${d} ${usRegion}`);
    rows.push({
      date: d,
      country: loc.country || '',
      countryCode: code === 'NA' ? '' : code,
      state: usRegion && usRegion !== 'US-Unknown' ? usRegion.slice(3) : (loc.state_code || ''),
      city: loc.city || '',
      source: `${sourceLabel(loc)}${loc.source !== 'iphone_photos' && backedUp ? ', photo' : ''}`,
      basis: day.planned ? BASIS.planned : day.assumed ? BASIS.assumed : BASIS.logged,
    });
  }
  return rows;
}

/** Days per country (and per US state), most first. Days not logged have no code or name; they and places without a code come last. */
export function summarize(rows) {
  const countries = new Map();
  const states = new Map();
  for (const r of rows) {
    const key = r.countryCode || r.country;
    const c = countries.get(key) || { code: r.countryCode, name: r.country, days: 0, assumed: 0, planned: 0 };
    c.days++;
    if (r.basis === BASIS.assumed) c.assumed++;
    if (r.basis === BASIS.planned) c.planned++;
    countries.set(key, c);
    if (key === 'US' && r.state) states.set(r.state, (states.get(r.state) || 0) + 1);
  }
  return {
    countries: [...countries.values()].sort((a, b) => (!a.code - !b.code) || !a.name - !b.name || b.days - a.days), // not logged last
    states: [...states.entries()].map(([state, days]) => ({ state, days })).sort((a, b) => b.days - a.days),
  };
}

/**
 * Days in a row in the same place, as one stay each. Days not logged in a row are one too, with no country.
 * @returns {{from, to, days, country, countryCode, state, city, sources: string[], assumed, planned}[]}
 */
export function groupStays(rows) {
  const stays = [];
  for (const r of rows) {
    let s = stays[stays.length - 1];
    if (!s || s.country !== r.country || s.state !== r.state || s.city !== r.city) {
      s = { from: r.date, to: r.date, days: 0, country: r.country, countryCode: r.countryCode, state: r.state, city: r.city, sources: [], assumed: 0, planned: 0 };
      stays.push(s);
    }
    s.to = r.date;
    s.days++;
    if (r.basis === BASIS.assumed) s.assumed++;
    if (r.basis === BASIS.planned) s.planned++;
    if (r.source && !s.sources.includes(r.source)) s.sources.push(r.source);
  }
  return stays;
}

const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export function dayRecordCSV(rows) {
  const header = ['Date', 'Country', 'Country code', 'US state', 'City', 'Source', 'Basis'];
  const lines = [header, ...rows.map((r) => [r.date, r.country, r.countryCode, r.state, r.city, r.source, r.basis])];
  return lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n';
}
