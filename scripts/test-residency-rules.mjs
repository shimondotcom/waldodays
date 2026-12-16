// Checks the residency rules: node scripts/test-residency-rules.mjs
import assert from 'node:assert/strict';
import { assignDays } from '../src/lib/dayAssignments.js';
import { evaluateRule, suggestRules } from '../src/lib/residencyRules.js';

const trip = (country, start_date, end_date, city = country) => ({ city, country, start_date, end_date });
const run = (id, trips, today, until = `${today.slice(0, 4)}-12-31`) =>
  evaluateRule(id, assignDays(trips, today, { until }), today);

// Israel 183: Jan 1 - Jun 30 in Israel is 181 days; the flight day out counts too.
{
  const trips = [trip('Israel', '2026-01-01', '2026-06-29'), trip('United States', '2026-06-30', '2026-12-31')];
  const r = run('il-183', trips, '2026-12-16');
  assert.equal(r.used, 181); // Jan 1..Jun 29 = 180, plus Jun 30 (left Israel that day)
  assert.equal(r.met, false);
  assert.equal(r.left, 1);
}

// Planned trips count toward the forecast, separately from days so far.
{
  const trips = [trip('Israel', '2026-01-01', '2026-03-31'), trip('United States', '2026-04-01', '2026-05-31'),
    trip('Israel', '2026-06-01', '2026-08-31')];
  const r = run('il-183', trips, '2026-05-15');
  assert.equal(r.used, 91); // Jan 1..Mar 31 = 90, plus Apr 1
  assert.equal(r.planned, 92); // Jun 1..Aug 31
  assert.equal(r.met, true);
}

// Israel 30 + 425 over three tax years.
{
  const trips = [trip('Israel', '2024-01-01', '2024-07-01'), trip('United States', '2024-07-02', '2024-12-31'),
    trip('Israel', '2025-01-01', '2025-07-01'), trip('United States', '2025-07-02', '2025-12-31'),
    trip('Israel', '2026-01-01', '2026-03-31'), trip('United States', '2026-04-01', '2026-12-31')];
  const r = run('il-425', trips, '2026-12-16');
  assert.equal(r.breakdown.thisYear, 91); // Jan 1..Mar 31 = 90, plus Apr 1
  assert.equal(r.breakdown.priorYears, 184 + 183); // 2024 is a leap year
  assert.equal(r.met, true);
}

// FEIE: a year abroad with one US trip. Arrival day back abroad isn't a full day.
{
  const trips = [trip('Israel', '2025-12-01', '2026-03-31'), trip('United States', '2026-04-01', '2026-04-20'),
    trip('Israel', '2026-04-21', '2026-12-31')];
  const r = run('feie-330', trips, '2026-12-16');
  // Window Dec 17 2025 - Dec 16 2026 = 365 days; not full abroad: Apr 1-20 (US) and Apr 21 (arrival).
  assert.equal(r.used, 365 - 21);
  assert.equal(r.breakdown.allowance, 35);
  assert.equal(r.left, 35 - 21);
  assert.equal(r.met, true);
}
{
  const trips = [trip('Israel', '2026-01-01', '2026-06-30'), trip('United States', '2026-07-01', '2026-08-31'),
    trip('Israel', '2026-09-01', '2026-12-31')];
  const r = run('feie-330', trips, '2026-12-16');
  assert.equal(r.met, false);
  assert.ok(r.left < 0);
}

// US substantial presence: 120 days this year + a third of 181 + a sixth of 121 = 200.
{
  const trips = [trip('United States', '2024-01-01', '2024-04-29'), trip('Israel', '2024-04-30', '2024-12-31'),
    trip('United States', '2025-01-01', '2025-06-29'), trip('Israel', '2025-06-30', '2025-12-31'),
    trip('United States', '2026-01-01', '2026-04-29'), trip('Israel', '2026-04-30', '2026-12-31')];
  const r = run('us-spt', trips, '2026-12-16');
  assert.equal(r.breakdown.thisYear, 120); // Jan 1..Apr 29 = 119, plus Apr 30
  assert.equal(r.breakdown.lastYear, 181); // Jan 1..Jun 29 = 180, plus Jun 30
  assert.equal(r.breakdown.yearBefore, 121);
  assert.equal(r.met, true);
}

// Schengen 90/180, entry and exit days both count, and a last safe day.
{
  const trips = [trip('United States', '2026-01-01', '2026-09-30'), trip('France', '2026-10-01', '2026-10-30', 'Paris')];
  const r = run('schengen-90-180', trips, '2026-10-30', '2026-10-30');
  assert.equal(r.used, 30);
  assert.equal(r.left, 60);
  assert.equal(r.lastSafeDay, '2026-12-29'); // 90 days from Oct 1
}

// Unknown days don't count; assumed ones (a gap of up to 7 days) do and are
// reported. A longer gap stays unknown (see dayAssignments.js).
{
  const trips = [trip('Israel', '2026-11-01', '2026-11-02')];
  const r = run('il-183', trips, '2026-11-09');
  assert.equal(r.used, 9);
  assert.equal(r.assumed, 7);
  const long = run('il-183', trips, '2026-11-10');
  assert.equal(long.used, 2);
  assert.equal(long.assumed, 0);
}

// Suggested rules come from the countries in your days.
assert.deepEqual(suggestRules(assignDays([trip('Israel', '2026-01-01', '2026-01-05'), trip('United States', '2026-01-06', '2026-01-09')], '2026-01-10')),
  ['il-183', 'il-425', 'feie-330']);
assert.deepEqual(suggestRules(assignDays([trip('Portugal', '2026-01-01', '2026-01-05')], '2026-01-10')), ['schengen-90-180']);

console.log('residency rules: ok');
