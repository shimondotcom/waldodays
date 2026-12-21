// node scripts/test-limit-alerts.mjs: checks src/lib/limitAlerts.js.
import assert from 'node:assert/strict';
import { alertLevel, alertLine, nextAlerts } from '../src/lib/limitAlerts.js';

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
console.log('limit alerts: ok');
