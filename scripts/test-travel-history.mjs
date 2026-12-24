// Checks which places count for the travel history: node scripts/test-travel-history.mjs
import assert from 'node:assert/strict';
import { travelHistory } from '../src/lib/travelHistory.js';

const today = '2026-12-24';
const trip = (country_code, start_date, end_date, more = {}) => ({ country_code, start_date, end_date, ...more });
const of = (trips, hidden) => travelHistory(trips, { today, hidden });

// A night counts; a layover doesn't; two one-day entries in a row do.
assert.deepEqual(of([trip('DE', '2020-01-05', '2020-01-06')]).countries, ['DE']);
assert.deepEqual(of([trip('DE', '2020-01-05', '2020-01-05')]).countries, []);
assert.deepEqual(of([trip('DE', '2020-01-05', '2020-01-05'), trip('DE', '2020-01-06', '2020-01-06')]).countries, ['DE']);
assert.deepEqual(of([trip('DE', '2020-01-05', '2020-01-05'), trip('DE', '2021-01-06', '2021-01-06')]).countries, []);

// Planned trips and ones waiting for review don't; a stay under way does, once a night has passed.
assert.deepEqual(of([trip('IT', '2027-01-05', '2027-01-09')]).countries, []);
assert.deepEqual(of([trip('IT', '2026-12-24', '2027-01-09')]).countries, []);
assert.deepEqual(of([trip('IT', '2026-12-23', '2027-01-09')]).countries, ['IT']);
assert.deepEqual(of([trip('IT', '2026-12-20', null)]).countries, ['IT']);
assert.deepEqual(of([trip('PT', '2020-01-05', '2020-01-09', { needs_review: true })]).countries, []);

// States: by code, by prefixed code, by name; back-to-back road trip stops each count.
const road = [
  trip('US', '2020-09-04', '2020-09-05', { state_code: 'IA' }),
  trip('US', '2020-09-05', '2020-09-07', { state_code: 'US-IL' }),
  trip('US', '2020-09-07', '2020-09-09', { city: 'Burlington', state: 'Vermont', state_code: 'VT' }),
];
assert.deepEqual(of(road), { countries: ['US'], states: ['IA', 'IL', 'VT'] });
// Safed saved with a US country code is in Israel, and isn't a US state.
assert.deepEqual(of([trip('US', '2025-08-01', '2025-08-03', { city: 'Safed', state_code: 'IL-Z' })]), { countries: ['IL'], states: [] });
assert.deepEqual(of([{ city: 'Somewhere', start_date: '2020-01-01', end_date: '2020-01-05' }]).countries, []);

// Hiding a state, a country, and the US with all its states.
assert.deepEqual(of(road, ['US-IA']), { countries: ['US'], states: ['IL', 'VT'] });
assert.deepEqual(of(road, ['US']), { countries: [], states: [] });
assert.deepEqual(of([...road, trip('DE', '2020-01-05', '2020-01-06')], ['DE']).countries, ['US']);
assert.deepEqual(of([...road, trip('DE', '2020-01-05', '2020-01-06')], null).countries, ['DE', 'US']);

// Alphabetical, whatever order the trips are in, and nothing else in the answer.
const mixed = of([trip('PT', '2024-01-01', '2024-01-05'), trip('DE', '2025-01-01', '2025-01-05')]);
assert.deepEqual(mixed, { countries: ['DE', 'PT'], states: [] });
console.log('travel history: ok');
