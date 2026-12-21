// node scripts/test-limit-alerts.mjs: checks src/lib/limitAlerts.js.
import assert from 'node:assert/strict';
import { alertLevel, alertLine, nextAlerts, quietRules } from '../src/lib/limitAlerts.js';
import { assignDays } from '../src/lib/dayAssignments.js';

const r = (id, left, met = false, extra = {}) => ({ id, label: id, left, met, note: 'note', ...extra });

assert.equal(alertLevel(r('il-183', 40)), null);
assert.equal(alertLevel(r('il-183', 30)), 30);
assert.equal(alertLevel(r('il-183', 15)), 30);
assert.equal(alertLevel(r('il-183', 14)), 14);
assert.equal(alertLevel(r('il-183', 0)), 7);
assert.equal(alertLevel(r('il-183', -1, true)), 'over');
assert.equal(alertLevel(r('il-425', -5, false)), null);
assert.equal(alertLevel(r('feie-330', -2, true)), null);
assert.equal(alertLevel(r('feie-330', -2, false)), 'over');
assert.equal(alertLevel(r('feie-330', 10, false)), 14);

// First run: one alert at the current level, not one per level passed.
let out = nextAlerts([r('il-183', 10)], {}, '2026-06-01');
assert.deepEqual(out.alerts.map((a) => a.level), [14]);
assert.deepEqual(out.sent, { 'il-183': { level: 14, at: '2026-06-01' } });

// Same level again: nothing.
out = nextAlerts([r('il-183', 9)], out.sent, '2026-06-02');
assert.equal(out.alerts.length, 0);
assert.equal(out.changed, false);

// Gets worse: alert.
out = nextAlerts([r('il-183', 6)], out.sent, '2026-06-05');
assert.deepEqual(out.alerts.map((a) => a.level), [7]);

// Over.
out = nextAlerts([r('il-183', -3, true)], out.sent, '2026-06-20');
assert.deepEqual(out.alerts.map((a) => a.level), ['over']);

// A planned trip is cancelled: less serious, no email, level kept.
out = nextAlerts([r('il-183', 20)], out.sent, '2026-06-21');
assert.equal(out.alerts.length, 0);
assert.equal(out.sent['il-183'].level, 'over');

// New year, far from the limit: cleared, so it can alert again.
out = nextAlerts([r('il-183', 182)], out.sent, '2027-01-01');
assert.deepEqual(out.sent, {});
assert.equal(out.changed, true);

// A rule no longer followed is dropped.
out = nextAlerts([], { 'us-spt': { level: 30, at: '2026-01-01' } }, '2026-02-01');
assert.deepEqual(out.sent, {});

assert.equal(alertLine({ result: r('il-183', 1), level: 7 }), 'il-183 (1 day left)');
// Quiet rules: already over on past days, or over last year too.
const loc = (code, start, end, extra = {}) => ({ city: code, country: code, country_code: code, start_date: start, end_date: end, ...extra });
const today = '2026-12-21';
const until = '2027-12-31';
// Lives in Israel: over 183 last year and this year. Never alerted.
let days = assignDays([loc('IL', '2025-01-01', '2027-01-10')], today, { until });
assert.deepEqual([...quietRules(['il-183', 'il-425'], days, today)].sort(), ['il-183', 'il-425']);
// Visitor: 100 days in Israel this year, none before, and a planned trip that
// would take them over. Not quiet, so the planned trip alerts.
days = assignDays([
  loc('US', '2025-01-01', '2026-03-01'),
  loc('IL', '2026-03-02', '2026-06-09'),
  loc('US', '2026-06-10', '2026-11-30'),
  loc('IL', '2026-12-01', '2026-12-21'),
  loc('IL', '2026-12-22', '2026-12-31', { planned: true }),
], today, { until });
assert.deepEqual([...quietRules(['il-183'], days, today)], []);
console.log('limit alerts: ok');
