// Checks trip detection from calendar events: node scripts/test-calendar-trips.mjs
import assert from 'node:assert/strict';
import { findSignals, buildTrips, learnHints, proposedDays, accountOf, prefixOf, flightDestination, tripDestination, eventDays, physicalLocation, exactAddress } from '../supabase/functions/_shared/calendarTrips.js';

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
assert.deepEqual(signals.map((s) => s.eventId), ['f1', 'h1', 'f2', 'f3', 'm1', 't1']);
assert.equal(signals.find((s) => s.eventId === 'm1').kind, 'meeting');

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
assert.deepEqual(trips.map((t) => [t.place.city, t.start, t.end, t.key, t.quiet]), [
  ['Lisbon', '2026-12-10', '2026-12-15', 'f1', false],
  ['Porto', '2026-12-15', '2026-12-18', 'f2', false],
  ['New York', '2026-12-18', '2026-12-18', 'f3', true], // home again: logged, never emailed
  ['Mexico City', '2027-03-01', '2027-03-07', 't1', false],
]);
assert.deepEqual(trips[0].eventIds, ['f1', 'h1']);
// The hotel's address wins over the flight's city centre.
assert.equal(trips[0].place.lat, 38.71);

// Nested trip: the later one cuts the earlier one short.
const nested = buildTrips(
  [{ kind: 'trip', eventId: 'a', place: 'Lisbon', start: '2027-05-01', end: '2027-05-10' },
   { kind: 'trip', eventId: 'b', place: 'Porto', start: '2027-05-04', end: '2027-05-06' }],
  places, home);
assert.deepEqual(nested.map((t) => [t.place.city, t.start, t.end, t.key]), [
  ['Lisbon', '2027-05-01', '2027-05-04', 'a'],
  ['Porto', '2027-05-04', '2027-05-07', 'b'],
  ['Lisbon', '2027-05-07', '2027-05-10', 'a@2027-05-07'], // back in Lisbon after Porto
]);

// Meetings: where the event is, is where you are.
assert.equal(physicalLocation('https://zoom.us/j/123'), null);
assert.equal(physicalLocation('Google Meet'), null);
assert.equal(physicalLocation('Microsoft Teams Meeting'), null);
assert.equal(physicalLocation('+972 50-123-4567'), null);
assert.equal(physicalLocation('Conference Room B'), null);
assert.equal(physicalLocation('Room 4'), null);
assert.equal(physicalLocation('Rothschild Blvd 22, Tel Aviv'), 'Rothschild Blvd 22, Tel Aviv');

const tlvHome = { home_city: 'Tel Aviv-Yafo', home_country: 'Israel', home_country_code: 'IL', home_lat: 32.08, home_lng: 34.78 };
const il = new Map([
  ['Rothschild 22, Tel Aviv', geo('Tel Aviv-Yafo', 'IL', 32.06, 34.77)],
  ['Azrieli, Ramat Gan', geo('Ramat Gan', 'IL', 32.08, 34.81)],
  ['Matam, Haifa', geo('Haifa', 'IL', 32.79, 34.96)],
  ['Dan Carmel Hotel, Haifa', geo('Haifa', 'IL', 32.8, 34.99)],
  ['Lisbon', geo('Lisbon', 'PT', 38.72, -9.14)],
  ['Avenida da Liberdade, Lisbon', geo('Lisbon', 'PT', 38.72, -9.14)],
]);
const at = (id, place, dateTime, extra = {}) => ({ id, summary: 'Meeting', location: place, start: { dateTime }, end: { dateTime }, ...extra });
const week = [
  at('m-sun', 'Rothschild 22, Tel Aviv', '2027-01-03T10:00:00+02:00'),
  at('m-mon', 'Azrieli, Ramat Gan', '2027-01-04T10:00:00+02:00'), // near home = home
  at('m-tue', 'Matam, Haifa', '2027-01-05T11:00:00+02:00'), // day trip to Haifa
  at('m-tue2', 'https://meet.google.com/abc', '2027-01-05T19:00:00+02:00'), // virtual: ignored
  at('m-wed', 'Rothschild 22, Tel Aviv', '2027-01-06T09:00:00+02:00'),
  at('m-inv', 'Matam, Haifa', '2027-01-07T09:00:00+02:00', { attendees: [{ self: true, responseStatus: 'needsAction' }] }), // never answered
  at('m-sun2', 'Rothschild 22, Tel Aviv', '2027-01-10T09:00:00+02:00'), // weekend bridged
];
const weekTrips = buildTrips(findSignals(week), il, tlvHome);
assert.deepEqual(weekTrips.map((t) => [t.place.city, t.start, t.end, t.home, t.quiet]), [
  ['Tel Aviv-Yafo', '2027-01-03', '2027-01-05', true, true],
  ['Haifa', '2027-01-05', '2027-01-06', false, true], // a day in Haifa: counted, nobody emailed
  ['Tel Aviv-Yafo', '2027-01-06', '2027-01-10', true, true],
]);

// Two days of meetings in Haifa and a hotel there: an overnight stay.
const overnight = buildTrips(findSignals([
  at('h-a', 'Matam, Haifa', '2027-02-01T10:00:00+02:00'),
  { id: 'h-hotel', summary: 'Stay at Dan Carmel', location: 'Dan Carmel Hotel, Haifa', start: { date: '2027-02-01' }, end: { date: '2027-02-02' } },
  at('h-b', 'Matam, Haifa', '2027-02-02T10:00:00+02:00'),
  at('h-c', 'Rothschild 22, Tel Aviv', '2027-02-02T20:00:00+02:00'), // evening back home
]), il, tlvHome);
assert.deepEqual(overnight.map((t) => [t.place.city, t.start, t.end, t.quiet, t.key]), [
  ['Haifa', '2027-02-01', '2027-02-02', false, 'h-hotel'], // a hotel makes it news
  ['Tel Aviv-Yafo', '2027-02-02', '2027-02-03', true, 'h-c'], // the evening at home: slept there
]);

// Meetings alone abroad: one day is a visit (quiet), two days means you slept there.
const visit = buildTrips(findSignals([at('lv1', 'Avenida da Liberdade, Lisbon', '2027-06-01T10:00:00+01:00')]), il, tlvHome);
assert.deepEqual(visit.map((t) => [t.place.city, t.quiet]), [['Lisbon', true]]);
const slept = buildTrips(findSignals([
  at('ls1', 'Avenida da Liberdade, Lisbon', '2027-06-01T10:00:00+01:00'),
  at('ls2', 'Avenida da Liberdade, Lisbon', '2027-06-02T10:00:00+01:00'),
]), il, tlvHome);
assert.deepEqual(slept.map((t) => [t.place.city, t.start, t.end, t.quiet, t.why]), [['Lisbon', '2027-06-01', '2027-06-02', false, 'nights abroad']]);

// In your own country, meetings only make a night with an evening there and the next morning there.
const commute = buildTrips(findSignals([
  at('c1', 'Matam, Haifa', '2027-07-04T11:00:00+03:00'),
  at('c2', 'Matam, Haifa', '2027-07-05T11:00:00+03:00'),
]), il, tlvHome);
assert.deepEqual(commute.map((t) => [t.place.city, t.why, t.quiet]), [['Haifa', 'day visit', true]]); // two day trips
const stayedOver = buildTrips(findSignals([
  at('s1', 'Matam, Haifa', '2027-07-04T19:30:00+03:00'),
  at('s2', 'Matam, Haifa', '2027-07-05T08:30:00+03:00'),
]), il, tlvHome);
assert.deepEqual(stayedOver.map((t) => [t.place.city, t.why, t.quiet]), [['Haifa', 'evening and next morning', false]]);
// A one-day "Trip to Haifa" is a visit too.
assert.equal(buildTrips(findSignals([{ id: 'tr', summary: 'Trip to Haifa', location: 'Matam, Haifa', start: { date: '2027-07-10' }, end: { date: '2027-07-11' } }]), il, tlvHome)[0].why, 'day visit');

// A meeting abroad with no flight, hotel or trip there is a same-name town, not a trip.
const lookalike = new Map([...il, ['Sarona', geo('Sarona', 'US', 45.7, -91.8)], ['Rua Garrett, Lisboa, Portugal', { ...geo('Lisbon', 'PT', 38.71, -9.14), country: 'Portugal' }]]);
assert.deepEqual(buildTrips(findSignals([at('sa', 'Sarona', '2027-08-01T10:00:00+03:00')]), lookalike, tlvHome), []);
// With a flight there, the flight places you; the bare-name meeting still doesn't.
assert.equal(buildTrips(findSignals([
  { id: 'fs', summary: 'Flight to Sarona', start: { dateTime: '2027-07-30T08:00:00+03:00' }, end: { dateTime: '2027-07-30T20:00:00-05:00' } },
  at('sa2', 'Sarona', '2027-08-01T10:00:00-05:00'),
]), lookalike, tlvHome)[0].eventIds.join(), 'fs');
// ...unless the address names the country.
assert.equal(buildTrips(findSignals([at('rg', 'Rua Garrett, Lisboa, Portugal', '2027-08-01T10:00:00+01:00')]), lookalike, tlvHome)[0].place.city, 'Lisbon');

// Flew to Lisbon, never logged the flight home, but meetings at home say so.
const back = buildTrips(findSignals([
  { id: 'fl', summary: 'Flight to Lisbon', start: { dateTime: '2027-03-01T08:00:00+02:00' }, end: { dateTime: '2027-03-01T12:00:00+00:00' } },
  at('lx', 'Avenida da Liberdade, Lisbon', '2027-03-02T15:00:00+00:00'),
  at('tlv', 'Rothschild 22, Tel Aviv', '2027-03-06T10:00:00+02:00'),
  { id: 'fl2', summary: 'Flight to Lisbon', start: { dateTime: '2027-04-01T08:00:00+02:00' }, end: { dateTime: '2027-04-01T12:00:00+00:00' } },
]), il, tlvHome);
assert.deepEqual(back.map((t) => [t.place.city, t.start, t.end]), [
  ['Lisbon', '2027-03-01', '2027-03-06'],
  ['Tel Aviv-Yafo', '2027-03-06', '2027-03-06'], // not Lisbon until April
  ['Lisbon', '2027-04-01', '2027-04-01'],
]);

// Days you logged yourself are left alone; the calendar fills around them.
const around = buildTrips(findSignals(week), il, tlvHome, { blocked: [{ start_date: '2027-01-04', end_date: '2027-01-06' }] });
assert.deepEqual(around.map((t) => [t.place.city, t.start, t.end]), [
  ['Tel Aviv-Yafo', '2027-01-03', '2027-01-03'],
  ['Tel Aviv-Yafo', '2027-01-06', '2027-01-10'],
]);

// A meeting only places you at an exact address, never at a bare name.
assert.equal(exactAddress('Sarona', geo('Sarona', 'US', 45.7, -91.8)), false);
assert.equal(exactAddress('Sarona Market', geo('Tel Aviv-Yafo', 'IL', 32.07, 34.79)), false);
assert.equal(exactAddress("Avrami's", geo('Mons', 'BE', 50.45, 3.95)), false);
assert.equal(exactAddress('Sarona Market, Aluf Kalman Magen St 3, Tel Aviv-Yafo, Israel', geo('Tel Aviv-Yafo', 'IL', 32.07, 34.79)), true);
assert.equal(exactAddress('Rothschild 22, Tel Aviv', geo('Tel Aviv-Yafo', 'IL', 32.06, 34.77)), true);
assert.equal(exactAddress('Matam, Haifa', geo('Haifa', 'IL', 32.79, 34.96)), true);
assert.equal(exactAddress('רוטשילד 22, תל אביב', geo('Tel Aviv-Yafo', 'IL', 32.06, 34.77)), true);
const vague = new Map([...il,
  ['Sarona Market', geo('Tel Aviv-Yafo', 'IL', 32.07, 34.79)],
  ["Avrami's", geo('Mons', 'BE', 50.45, 3.95)],
  ['Sarona', geo('Sarona', 'US', 45.7, -91.8)],
  ['Matam, Haifa', geo('Haifa', 'IL', 32.79, 34.96)],
]);
assert.deepEqual(buildTrips(findSignals([
  at('v1', 'Sarona Market', '2027-12-07T10:00:00+02:00'),
  at('v2', "Avrami's", '2027-12-08T20:00:00+02:00'),
  at('v3', 'Sarona', '2027-12-09T10:00:00+02:00'),
]), vague, tlvHome), []);
assert.deepEqual(buildTrips(findSignals([at('v4', 'Matam, Haifa', '2027-12-10T10:00:00+02:00')]), vague, tlvHome).map((t) => t.place.city), ['Haifa']);

// Home until something says otherwise.
const tlvRow = (start, end) => ({ city: 'Tel Aviv-Yafo', country: 'Israel', country_code: 'IL', start_date: start, end_date: end, coordinates: { lat: 32.08, lng: 34.78 } });
const lisRow = (start, end) => ({ city: 'Lisbon', country: 'Portugal', country_code: 'PT', start_date: start, end_date: end, coordinates: { lat: 38.72, lng: -9.14 } });
// Your own stay at home ended yesterday, nothing since: a home stay runs from its end to today.
const assumed = buildTrips([], new Map(), tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')], today: '2026-12-07' });
assert.deepEqual(assumed.map((t) => [t.place.city, t.start, t.end, t.key, t.assumedHome, t.quiet]), [['Tel Aviv-Yafo', '2026-12-06', '2026-12-07', 'home', true, true]]);
// A calendar stay at home that ended before today is stretched to today.
const stretched = buildTrips(findSignals([at('h1', 'Rothschild 22, Tel Aviv', '2026-12-03T10:00:00+02:00')]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-03')], today: '2026-12-07' });
assert.deepEqual(stretched.map((t) => [t.start, t.end, t.assumedHome]), [['2026-12-03', '2026-12-07', true]]);
// Abroad: never assumed to go on.
assert.deepEqual(buildTrips([], new Map(), tlvHome, { blocked: [lisRow('2026-12-01', '2026-12-05')], today: '2026-12-07' }), []);
// Something covers today (a trip you logged): nothing assumed.
assert.deepEqual(buildTrips([], new Map(), tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-03'), lisRow('2026-12-03', '2026-12-10')], today: '2026-12-07' }), []);
// A flight away after the home stay: the trip takes over, home isn't stretched.
const away = buildTrips(findSignals([{ id: 'fa', summary: 'Flight to Lisbon', start: { dateTime: '2026-12-05T08:00:00+02:00' }, end: { dateTime: '2026-12-05T12:00:00+00:00' } }]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-04')], today: '2026-12-07' });
assert.deepEqual(away.map((t) => [t.place.city, t.assumedHome || false]), [['Lisbon', false]]);
// A future trip doesn't stop home running up to today.
const ahead = buildTrips(findSignals([{ id: 'tr2', summary: 'Trip to Lisbon', location: 'Avenida da Liberdade, Lisbon', start: { date: '2026-12-20' }, end: { date: '2026-12-24' } }]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')], today: '2026-12-07' });
assert.deepEqual(ahead.map((t) => [t.place.city, t.start, t.end]), [['Tel Aviv-Yafo', '2026-12-06', '2026-12-07'], ['Lisbon', '2026-12-20', '2026-12-23']]);
// Without today (older callers), nothing changes.
assert.deepEqual(buildTrips([], new Map(), tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')] }), []);

// Something in the same city a few days on: you stay until then.
const yafo = 'Ben Azzai 1, Yafo (by the Greek market), 1st floor upstairs';
const unsure = new Map([...il,
  [yafo, { ...geo('Tel Aviv', 'IL', 32.05, 34.79), weak: true }], // geocoder wasn't sure (0.46)
  ['Avenida da Liberdade, Lisbon', geo('Lisbon', 'PT', 38.72, -9.14)],
  ['Rua Garrett, Lisboa, Portugal', { ...geo('Lisbon', 'PT', 38.71, -9.14), country: 'Portugal', weak: true }],
]);
// Your stay, a meeting on the 9th, and an unsure address on the 10th at 7:15pm:
// the stay runs through that night, to the 11th.
const hanukkah = buildTrips(findSignals([
  at('dz', 'Rothschild 22, Tel Aviv', '2026-12-09T16:00:00+02:00'),
  at('yf', yafo, '2026-12-10T19:15:00+02:00'),
]), unsure, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-03')], today: '2026-12-11' });
assert.deepEqual(hanukkah.map((t) => [t.place.city, t.start, t.end, t.eventIds.join()]), [['Tel Aviv-Yafo', '2026-12-03', '2026-12-11', 'dz,yf']]);
// An unsure address alone never puts you somewhere new.
assert.deepEqual(buildTrips(findSignals([at('yf', yafo, '2026-12-10T19:15:00+02:00')]), unsure, tlvHome), []);
// A meeting at home two days after your stay ends: home runs on to it, no gap.
const nextAtHome = buildTrips(findSignals([at('m9', 'Rothschild 22, Tel Aviv', '2026-12-09T10:00:00+02:00')]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')], today: '2026-12-09' });
assert.deepEqual(nextAtHome.map((t) => [t.start, t.end, t.key]), [['2026-12-06', '2026-12-09', 'm9']]);
// Before that day comes, the meeting is only a plan: home runs to today, no further.
const planned = buildTrips(findSignals([at('m9', 'Rothschild 22, Tel Aviv', '2026-12-09T10:00:00+02:00')]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')], today: '2026-12-07' });
assert.deepEqual(planned.map((t) => [t.start, t.end, t.key]), [['2026-12-06', '2026-12-07', 'home']]);
// A wedding at home weeks ahead, and dinners after it: no stay is made from them.
const wedding = buildTrips(findSignals([
  at('wd', 'Rothschild 22, Tel Aviv', '2027-02-18T19:00:00+02:00'),
  at('dn', 'Rothschild 22, Tel Aviv', '2027-02-25T20:00:00+02:00'),
]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-20')], today: '2026-12-21' });
assert.deepEqual(wedding.map((t) => [t.start, t.end, t.key]), [['2026-12-20', '2026-12-21', 'home']]);
// ...but the wedding shows as a proposed day (the dinner too: at an address, in person).
const weddingSigs = findSignals([
  at('wd', 'Rothschild 22, Tel Aviv', '2027-02-18T19:00:00+02:00'),
  at('vc', 'https://zoom.us/j/123', '2027-02-25T10:00:00+02:00'),
]);
const proposed = proposedDays(weddingSigs, il, tlvHome, wedding, { today: '2026-12-21', blocked: [tlvRow('2026-11-22', '2026-12-20')] });
assert.deepEqual(proposed.map((p) => [p.day, p.city, p.key]), [['2027-02-18', 'Tel Aviv-Yafo', 'wd']]);
// Today or before: not proposed (it counts for real). Days a trip covers: left to the trip.
assert.deepEqual(proposedDays(weddingSigs, il, tlvHome, [], { today: '2027-02-18' }), []);
assert.deepEqual(proposedDays(weddingSigs, il, tlvHome, [{ start: '2027-02-17', end: '2027-02-20' }], { today: '2026-12-21' }), []);
// A flight ahead still makes a trip ahead.
const flyLater = buildTrips(findSignals([{ id: 'fl', summary: 'Flight to Lisbon', start: { dateTime: '2027-02-18T08:00:00+02:00' }, end: { dateTime: '2027-02-18T12:00:00+00:00' } }]), il, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-21')], today: '2026-12-21' });
assert.deepEqual(flyLater.map((t) => [t.place.city, t.start]), [['Lisbon', '2027-02-18']]);
// Only an unsure address ahead: still carried on, and quiet.
const onlyUnsure = buildTrips(findSignals([at('yf', yafo, '2026-12-09T19:15:00+02:00')]), unsure, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')], today: '2026-12-09' });
assert.deepEqual(onlyUnsure.map((t) => [t.start, t.end, t.key, t.quiet, t.why]), [['2026-12-06', '2026-12-10', 'yf', true, 'home']]);
// Too far ahead (more than 8 days at home): home runs to today only.
const farOff = buildTrips(findSignals([at('yf', yafo, '2026-12-20T19:15:00+02:00')]), unsure, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')], today: '2026-12-07' });
assert.deepEqual(farOff.map((t) => [t.start, t.end, t.assumedHome]), [['2026-12-06', '2026-12-07', true]]);
// A day in Haifa in between: the Tel Aviv stay doesn't jump over it.
const haifaFirst = buildTrips(findSignals([
  at('hf', 'Matam, Haifa', '2026-12-08T20:00:00+02:00'),
  at('yf', yafo, '2026-12-09T19:15:00+02:00'),
]), unsure, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06')] });
assert.deepEqual(haifaFirst.map((t) => [t.place.city, t.start, t.end]), [['Haifa', '2026-12-08', '2026-12-08']]);
// Days you logged yourself in between: not bridged.
const loggedBetween = buildTrips(findSignals([at('yf', yafo, '2026-12-12T19:15:00+02:00')]), unsure, tlvHome, { blocked: [tlvRow('2026-11-22', '2026-12-06'), lisRow('2026-12-07', '2026-12-10')] });
assert.deepEqual(loggedBetween, []);
// Abroad: up to 3 days. Your Lisbon stay, a meeting there two days on: one stay.
const lisbonOn = buildTrips(findSignals([at('lx', 'Avenida da Liberdade, Lisbon', '2026-12-07T10:00:00+00:00')]), unsure, tlvHome, { blocked: [lisRow('2026-12-01', '2026-12-05')] });
assert.deepEqual(lisbonOn.map((t) => [t.place.city, t.start, t.end]), [['Lisbon', '2026-12-05', '2026-12-07']]);
// ...an unsure address abroad works too, but not a week later.
const lisbonUnsure = buildTrips(findSignals([at('rg', 'Rua Garrett, Lisboa, Portugal', '2026-12-07T10:00:00+00:00')]), unsure, tlvHome, { blocked: [lisRow('2026-12-01', '2026-12-05')] });
assert.deepEqual(lisbonUnsure.map((t) => [t.start, t.end, t.quiet, t.why]), [['2026-12-05', '2026-12-07', true, 'carried on']]);
assert.deepEqual(buildTrips(findSignals([at('rg', 'Rua Garrett, Lisboa, Portugal', '2026-12-12T10:00:00+00:00')]), unsure, tlvHome, { blocked: [lisRow('2026-12-01', '2026-12-05')] }), []);

// Evenings: a stay whose last day ends with an evening there ends the next day.
const endOf = (evs, opts) => buildTrips(findSignals(evs), il, tlvHome, opts).map((t) => [t.place.city, t.start, t.end]);
// At home, a morning meeting: that day. An evening one: the next day.
assert.deepEqual(endOf([at('am', 'Rothschild 22, Tel Aviv', '2027-09-01T10:00:00+03:00')]), [['Tel Aviv-Yafo', '2027-09-01', '2027-09-01']]);
assert.deepEqual(endOf([at('pm', 'Rothschild 22, Tel Aviv', '2027-09-01T19:00:00+03:00')]), [['Tel Aviv-Yafo', '2027-09-01', '2027-09-02']]);
// Dinner in Haifa: a day visit in your own country, you drive home.
assert.deepEqual(endOf([at('hd', 'Matam, Haifa', '2027-09-01T19:00:00+03:00')]), [['Haifa', '2027-09-01', '2027-09-01']]);
// Abroad, an evening meeting: you slept there.
assert.deepEqual(endOf([at('ld', 'Avenida da Liberdade, Lisbon', '2027-09-01T20:00:00+01:00')]), [['Lisbon', '2027-09-01', '2027-09-02']]);
// Morning on the last day, even after an evening the day before: that day.
assert.deepEqual(endOf([
  at('e1', 'Avenida da Liberdade, Lisbon', '2027-09-01T20:00:00+01:00'),
  at('e2', 'Avenida da Liberdade, Lisbon', '2027-09-02T09:00:00+01:00'),
]), [['Lisbon', '2027-09-01', '2027-09-02']]);
// An evening somewhere else on the last day: that place's stay ends the next day, not this one.
assert.deepEqual(endOf([
  at('w1', 'Rothschild 22, Tel Aviv', '2027-09-01T10:00:00+03:00'),
  at('w2', 'Avenida da Liberdade, Lisbon', '2027-09-03T20:00:00+01:00'),
]), [['Tel Aviv-Yafo', '2027-09-01', '2027-09-01'], ['Lisbon', '2027-09-03', '2027-09-04']]);

// Learning from your past: vague events that always happened in one city.
const jlm = { city: 'Jerusalem', country: 'Israel', country_code: 'IL', coordinates: { lat: 31.78, lng: 35.22 } };
const tlv = { city: 'Tel Aviv-Yafo', country: 'Israel', country_code: 'IL', coordinates: { lat: 32.08, lng: 34.78 } };
const past = [{ ...tlv, start_date: '2026-11-11', end_date: '2026-11-20' }, { ...jlm, start_date: '2026-11-20', end_date: '2026-11-22' }, { ...tlv, start_date: '2026-11-22', end_date: '2026-12-13' }];
const weekly = (id, series, dateTime, extra = {}) => ({ id, recurringEventId: series, summary: 'Hillel', start: { dateTime }, end: { dateTime }, ...extra });
const learnFrom = [
  weekly('h1', 'hillel', '2026-11-18T14:00:00+02:00'),
  weekly('h2', 'hillel', '2026-12-03T12:00:00+02:00'),
  weekly('h3', 'hillel', '2026-12-17T12:00:00+02:00'),
  weekly('r1', 'run', '2026-11-18T08:15:00+02:00', { summary: 'Run | Miguel & Dana' }),
  weekly('r2', 'run', '2026-12-18T08:00:00+02:00', { summary: 'Run | Miguel & Dana' }), // only one past run
  weekly('d1', 'dekel', '2026-11-18T09:30:00+02:00', { summary: 'Dekel', hangoutLink: 'https://meet.google.com/x' }),
  weekly('d2', 'dekel', '2026-12-02T09:30:00+02:00', { summary: 'Dekel', hangoutLink: 'https://meet.google.com/x' }),
  weekly('d3', 'dekel', '2026-12-16T09:30:00+02:00', { summary: 'Dekel', hangoutLink: 'https://meet.google.com/x' }), // a video call: teaches nothing
  weekly('f1', 'ft', '2026-11-18T18:30:00+02:00', { summary: 'FaceTime with Alex' }),
  weekly('f2', 'ft', '2026-12-02T18:30:00+02:00', { summary: 'FaceTime with Alex' }),
  weekly('f3', 'ft', '2026-12-16T18:30:00+02:00', { summary: 'FaceTime with Alex' }),
  weekly('m1', 'mixed', '2026-11-18T10:00:00+02:00'),
  weekly('m2', 'mixed', '2026-11-21T10:00:00+02:00'), // that one was in Jerusalem
  weekly('m3', 'mixed', '2026-12-19T10:00:00+02:00'),
  { id: 'a1', summary: 'Shiur', location: 'Avramis', start: { dateTime: '2026-11-17T20:00:00+02:00' }, end: { dateTime: '2026-11-17T21:00:00+02:00' } },
  { id: 'a2', summary: 'Shiur', location: 'Avramis', start: { dateTime: '2026-12-08T20:00:00+02:00' }, end: { dateTime: '2026-12-08T21:00:00+02:00' } },
  { id: 'a3', summary: 'Another shiur', location: 'avramis ', start: { dateTime: '2026-12-22T20:00:00+02:00' }, end: { dateTime: '2026-12-22T21:00:00+02:00' } },
  { id: 'x1', summary: 'Hillel', recurringEventId: 'hillel', status: 'cancelled', start: { dateTime: '2026-12-24T12:00:00+02:00' }, end: { dateTime: '2026-12-24T12:00:00+02:00' } },
];
const hints = learnHints(learnFrom, past, '2026-12-14');
// Hillel: two past days, both Tel Aviv. Avramis too, whatever the spelling case.
// One past run, a video call, a FaceTime, a series seen in two cities, a cancelled one: nothing.
assert.deepEqual(hints.map((h) => [h.eventId, h.start, h.geo.city]), [
  ['h1', '2026-11-18', 'Tel Aviv-Yafo'], ['h2', '2026-12-03', 'Tel Aviv-Yafo'], ['h3', '2026-12-17', 'Tel Aviv-Yafo'],
  ['a1', '2026-11-17', 'Tel Aviv-Yafo'], ['a2', '2026-12-08', 'Tel Aviv-Yafo'], ['a3', '2026-12-22', 'Tel Aviv-Yafo'],
]);
// A day you moved teaches nothing: the gym the morning you left for Zefat
// doesn't make the gym "sometimes in Zefat".
const zefatTrip = [...past.slice(0, 1), { city: 'Zefat', country: 'Israel', country_code: 'IL', start_date: '2026-11-20', end_date: '2026-11-22' }, ...past.slice(2)];
const gym = (id, dateTime) => ({ id, summary: 'GAINS TSH', location: 'TSHARNICHOVSKI', start: { dateTime }, end: { dateTime } });
const gymHints = learnHints([
  gym('g1', '2026-11-12T11:20:00+02:00'),
  gym('g2', '2026-11-20T09:30:00+02:00'), // the morning you left for Zefat
  gym('g3', '2026-12-03T17:00:00+02:00'),
  gym('g4', '2026-12-17T17:45:00+02:00'),
], zefatTrip, '2026-12-14');
assert.deepEqual(gymHints.map((h) => [h.eventId, h.geo.city]), [['g1', 'Tel Aviv-Yafo'], ['g2', 'Tel Aviv-Yafo'], ['g3', 'Tel Aviv-Yafo'], ['g4', 'Tel Aviv-Yafo']]);
// A session on a day you were really somewhere else still stops it.
assert.deepEqual(learnHints([...[1, 2, 3].map((i) => gym(`g${i}`, `2026-12-0${i}T09:00:00+02:00`)), gym('z', '2026-11-21T09:00:00+02:00')], zefatTrip, '2026-12-14'), []);
// Without today, or without a journal, nothing is learned.
assert.deepEqual(learnHints(learnFrom, past, null), []);
assert.deepEqual(learnHints(learnFrom, [], '2026-12-14'), []);
// Your stay ends on the 13th; Hillel on the 17th (once that day has come) says you're still in Tel Aviv. Quiet: a guess, never emailed.
const untilHillel = buildTrips([], new Map(), tlvHome, { blocked: past, today: '2026-12-17', hints: hints.filter((h) => h.eventId !== 'a3') });
assert.deepEqual(untilHillel.map((t) => [t.place.city, t.start, t.end, t.key, t.quiet]), [['Tel Aviv-Yafo', '2026-12-13', '2026-12-17', 'h3', true]]);
// ...and Avramis on the 22nd at 8pm carries it on through that night.
const learnedStay = buildTrips([], new Map(), tlvHome, { blocked: past, today: '2026-12-22', hints });
assert.deepEqual(learnedStay.map((t) => [t.start, t.end, t.eventIds.join()]), [['2026-12-13', '2026-12-23', 'h3,a3']]);
// A hint never puts you somewhere new: a learned Jerusalem event while you're in Tel Aviv changes nothing.
const elsewhere = buildTrips([], new Map(), tlvHome, { blocked: past, today: '2026-12-13', hints: [{ kind: 'hint', eventId: 'j', start: '2026-12-15', end: '2026-12-15', time: '12:00', geo: jlm }] });
assert.deepEqual(elsewhere, []);
// ...nor without a stay to carry on.
assert.deepEqual(buildTrips([], new Map(), tlvHome, { hints }), []);

// Several Google accounts: which one a trip key came from.
const first = { id: 'c1', event_prefix: '' }; // connected before there could be several
const work = { id: 'c2', event_prefix: 'c2/' };
const fresh = { id: 'c3' }; // prefix not saved yet
assert.equal(prefixOf(fresh), 'c3/');
const accts = [first, work, fresh];
assert.equal(accountOf('primary:814r8atcdjb348oo3tf67louuc', accts), first);
assert.equal(accountOf('primary:abc@2026-12-07', accts), first);
assert.equal(accountOf('team@group.calendar.google.com:abc', accts), first);
assert.equal(accountOf('c2/primary:abc', accts), work);
assert.equal(accountOf('c3/primary:abc@2026-12-07', accts), fresh);
assert.equal(accountOf('home', accts), 'everyone');
assert.equal(accountOf('home@2026-12-06', accts), 'everyone');
// An account that was disconnected: its trips have no account.
assert.equal(accountOf('c9/primary:abc', accts), null);
assert.equal(accountOf('primary:abc', [work, fresh]), null);

console.log('calendar trip detection: all checks passed');
