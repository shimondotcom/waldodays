// node scripts/test-x-location.mjs: checks supabase/functions/_shared/xLocation.js.
import assert from 'node:assert/strict';
import { formatLocation, MAX_LOCATION_LENGTH } from '../supabase/functions/_shared/xLocation.js';

assert.equal(formatLocation({ city: 'Tel Aviv-Yafo', country: 'Israel', country_code: 'IL' }), 'Tel Aviv-Yafo, Israel');
// Only city and country: a state never appears.
assert.equal(formatLocation({ city: 'Austin', state: 'Texas', country: 'United States', country_code: 'US' }), 'Austin, United States');
// Too long with the country name: the code instead.
assert.equal(formatLocation({ city: 'Rancho Cucamonga City', country: 'United States', country_code: 'US' }), 'Rancho Cucamonga City, US');
// Exactly 30 fits.
assert.equal(formatLocation({ city: 'A'.repeat(22), country: 'Israel' }).length, MAX_LOCATION_LENGTH);
// Too long even alone: cut.
assert.equal(formatLocation({ city: 'B'.repeat(40), country: 'Wales', country_code: 'GB' }), 'B'.repeat(30));
assert.equal(formatLocation({ city: ' Lisbon ', country: null }), 'Lisbon');
assert.equal(formatLocation({ city: '', country: 'Israel' }), null);
assert.equal(formatLocation(null), null);
console.log('x location: ok');
