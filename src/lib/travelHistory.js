// The countries and US states someone has stayed in, for the travel history on
// their profile. The profile page's preview and the public endpoint
// (supabase/functions/getProfileByProfileId) both run this, so the preview is
// exactly what other people get.
//
// A place counts once you've spent a night there: two days in a row logged.
// That leaves out layovers and days you only passed through. Planned trips and
// calendar trips waiting for your review don't count.
//
// Only codes come out, in alphabetical order, so nothing about when, how long
// or how often can be read from them.
import { regionFor } from './regions.js';
import { addDays } from './dayAssignments.js';

const STATE_CODES = new Set(('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV '
  + 'NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY').split(' '));

function placesOf(trip) {
  const country = regionFor(trip, 'global');
  if (!/^[A-Z]{2}$/.test(country) || country === 'NA') return [];
  if (country !== 'US') return [country];
  // regionFor gives 'US-CA', but some saved trips have 'US-CA' as the state code itself.
  const state = regionFor(trip, 'us').replace(/^(US-)+/, '').toUpperCase();
  return STATE_CODES.has(state) ? [country, `US-${state}`] : [country];
}

/**
 * @param {Array<object>} trips LocationEvent rows
 * @param {{hidden?: string[]|null, today?: string}} [options] hidden: codes to leave out
 *   ('DE', 'US-VT'; hiding 'US' leaves out every state too)
 * @returns {{countries: string[], states: string[]}} ISO country codes, and US state codes ('CA')
 */
export function travelHistory(trips, { hidden = [], today = new Date().toISOString().slice(0, 10) } = {}) {
  const daysIn = new Map();
  for (const trip of trips || []) {
    if (!trip?.start_date || trip.needs_review) continue;
    const start = trip.start_date.slice(0, 10);
    const end = trip.end_date && trip.end_date.slice(0, 10) < today ? trip.end_date.slice(0, 10) : today;
    for (const place of placesOf(trip)) {
      if (!daysIn.has(place)) daysIn.set(place, new Set());
      const days = daysIn.get(place);
      for (let d = start; d <= end; d = addDays(d, 1)) days.add(d);
    }
  }

  const out = new Set(hidden || []);
  const stayed = [...daysIn]
    .filter(([place, days]) => !out.has(place) && [...days].some((d) => days.has(addDays(d, 1))))
    .map(([place]) => place)
    .sort();
  return {
    countries: stayed.filter((p) => p.length === 2),
    states: out.has('US') ? [] : stayed.filter((p) => p.startsWith('US-')).map((p) => p.slice(3)),
  };
}
