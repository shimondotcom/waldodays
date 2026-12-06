// Checks how days are assigned for the per-country counts: node scripts/test-day-assignments.mjs
import assert from 'node:assert/strict';
import { assignDays, addDays } from '../src/lib/dayAssignments.js';

const tlv = { city: 'Tel Aviv-Yafo', country: 'Israel', start_date: '2026-11-22', end_date: '2026-11-27' };
const jlm = { city: 'Jerusalem', country: 'Israel', start_date: '2026-11-27', end_date: '2026-11-28' };
const lis = { city: 'Lisbon', country: 'Portugal', start_date: '2026-12-02', end_date: '2026-12-03' };
const later = { city: 'Rome', country: 'Italy', start_date: '2026-12-20', end_date: '2026-12-24' };

const days = assignDays([lis, tlv, jlm, later], '2026-12-06');
const at = (d) => days.get(d) && { city: days.get(d).loc.city, assumed: days.get(d).assumed };

assert.equal(days.size, 15); // Nov 22 .. Dec 6
assert.equal(at('2026-11-21'), undefined); // before your first trip: unaccounted
assert.deepEqual(at('2026-11-22'), { city: 'Tel Aviv-Yafo', assumed: false });
assert.deepEqual(at('2026-11-27'), { city: 'Jerusalem', assumed: false }); // the later trip wins the overlap
assert.deepEqual(at('2026-11-29'), { city: 'Jerusalem', assumed: true }); // weekend gap: still in Jerusalem
assert.deepEqual(at('2026-12-01'), { city: 'Jerusalem', assumed: true });
assert.deepEqual(at('2026-12-02'), { city: 'Lisbon', assumed: false });
assert.deepEqual(at('2026-12-06'), { city: 'Lisbon', assumed: true }); // up to today
assert.equal(at('2026-12-07'), undefined); // never past today
assert.equal(at('2026-12-20'), undefined); // future trips aren't counted yet

// A trip with no end date runs to today and isn't "assumed".
const open = assignDays([{ city: 'Berlin', start_date: '2026-12-01', end_date: null }], '2026-12-03');
assert.deepEqual([...open.values()].map((d) => d.assumed), [false, false, false]);

assert.equal(assignDays([], '2026-12-06').size, 0);
assert.equal(assignDays([later], '2026-12-06').size, 0); // only future trips: nothing yet
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(addDays('2026-03-29', 1), '2026-03-30'); // DST changeover doesn't skip a day

console.log('day assignments: ok');
