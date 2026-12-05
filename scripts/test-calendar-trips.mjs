// Checks trip detection from calendar events: node scripts/test-calendar-trips.mjs
import assert from 'node:assert/strict';
import { findSignals, buildTrips, flightDestination, tripDestination, eventDays } from '../supabase/functions/_shared/calendarTrips.js';

assert.equal(flightDestination('Flight to London (BA 286)'), 'London');
assert.equal(flightDestination('✈ Flight to Paris'), 'Paris');
assert.equal(flightDestination('TP 1234 SFO to LIS'), 'LIS');
assert.equal(flightDestination('SFO to LIS'), 'LIS');
assert.equal(flightDestination('Flight from New York to Lisbon'), 'Lisbon');
assert.equal(flightDestination('Flight: SFO → Tokyo'), 'Tokyo');
assert.equal(flightDestination('Team sync'), null);
assert.equal(flightDestination('Call to discuss flight plans'), null);
assert.equal(tripDestination('Trip to Lisbon'), 'Lisbon');
assert.equal(tripDestination('Vacation in Rome, Italy'), 'Rome, Italy');
assert.equal(tripDestination('Berlin trip'), 'Berlin');
assert.equal(tripDestination('Visiting Mom'), 'Mom'); // geocoding drops this (no city)
assert.equal(tripDestination('Lunch with Dana'), null);
assert.deepEqual(eventDays({ start: { date: '2026-12-10' }, end: { date: '2026-12-15' } }), { start: '2026-12-10', end: '2026-12-14' });
assert.deepEqual(eventDays({ start: { dateTime: '2026-12-10T23:00:00-08:00' }, end: { dateTime: '2026-12-11T09:00:00+00:00' } }), { start: '2026-12-10', end: '2026-12-11' });

const events = [
  { id: 'f1', summary: 'Flight to Lisbon (TP 238)', location: 'Newark EWR', start: { dateTime: '2026-12-10T18:00:00-05:00' }, end: { dateTime: '2026-12-11T06:00:00+00:00' }, eventType: 'fromGmail' },
  { id: 'h1', summary: 'Stay at Memmo Alfama', location: 'Tv. Merceeiras 27, 1100-348 Lisboa, Portugal', start: { date: '2026-12-11' }, end: { date: '2026-12-15' }, eventType: 'fromGmail' },
  { id: 'f2', summary: 'Flight to Porto', start: { dateTime: '2026-12-15T10:00:00+00:00' }, end: { dateTime: '2026-12-15T11:00:00+00:00' } },
  { id: 'f3', summary: 'Flight to New York (TP 237)', start: { dateTime: '2026-12-18T11:00:00+00:00' }, end: { dateTime: '2026-12-18T15:00:00-05:00' } },
  { id: 'm1', summary: 'Dinner', location: 'Some restaurant, Lisbon', start: { dateTime: '2026-12-12T20:00:00+00:00' }, end: { dateTime: '2026-12-12T22:00:00+00:00' } },
  { id: 'x1', summary: 'Trip to Rome', start: { date: '2027-01-05' }, end: { date: '2027-01-09' }, status: 'cancelled' },
  { id: 'd1', summary: 'Trip to Berlin', start: { date: '2027-02-01' }, end: { date: '2027-02-04' }, attendees: [{ self: true, responseStatus: 'declined' }] },
  { id: 't1', summary: 'Mexico City, Mexico, March 2027', location: 'Mexico City, Mexico', start: { date: '2027-03-01' }, end: { date: '2027-03-08' } },
  { id: 'o1', summary: 'Out of office', start: { date: '2027-03-01' }, end: { date: '2027-03-08' }, eventType: 'outOfOffice', location: 'Cancun' },
];
const signals = findSignals(events);
assert.deepEqual(signals.map((s) => s.eventId), ['f1', 'h1', 'f2', 'f3', 't1']);

const geo = (city, country_code, lat, lng) => ({ city, country: country_code, country_code, lat, lng });
const places = new Map([
  ['Lisbon', geo('Lisbon', 'PT', 38.72, -9.14)],
  ['Tv. Merceeiras 27, 1100-348 Lisboa, Portugal', geo('Lisbon', 'PT', 38.71, -9.13)],
  ['Porto', geo('Porto', 'PT', 41.15, -8.61)],
  ['New York', geo('New York', 'US', 40.71, -74.0)],
  ['Mexico City, Mexico', geo('Mexico City', 'MX', 19.43, -99.13)],
]);
const home = { home_city: 'New York', home_country_code: 'US', home_lat: 40.71, home_lng: -74.0 };
const trips = buildTrips(signals, places, home);
assert.deepEqual(trips.map((t) => [t.place.city, t.start, t.end, t.key]), [
  ['Lisbon', '2026-12-10', '2026-12-15', 'f1'],
  ['Porto', '2026-12-15', '2026-12-18', 'f2'],
  ['Mexico City', '2027-03-01', '2027-03-07', 't1'],
]);
assert.deepEqual(trips[0].eventIds, ['f1', 'h1']);
// The hotel's address wins over the flight's city centre.
assert.equal(trips[0].place.lat, 38.71);

// Nested trip: the later one cuts the earlier one short.
const nested = buildTrips(
  [{ kind: 'trip', eventId: 'a', place: 'Lisbon', start: '2027-05-01', end: '2027-05-10' },
   { kind: 'trip', eventId: 'b', place: 'Porto', start: '2027-05-04', end: '2027-05-06' }],
  places, home);
assert.deepEqual(nested.map((t) => [t.place.city, t.start, t.end]), [['Lisbon', '2027-05-01', '2027-05-04'], ['Porto', '2027-05-04', '2027-05-06']]);

console.log('calendar trip detection: all checks passed');
