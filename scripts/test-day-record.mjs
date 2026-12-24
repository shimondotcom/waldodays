// Checks the day-by-day export: node scripts/test-day-record.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { buildDayRecord, dayRecordCSV, groupStays, summarize } from '../src/lib/dayRecord.js';
import { dayRecordPDF, scriptsNeeded } from '../src/lib/dayRecordPdf.js';

const trips = [
  { city: 'Tel Aviv-Yafo', country: 'Israel', start_date: '2026-03-01', end_date: '2026-03-03', source: 'google_calendar' },
  { city: 'New York', country: 'United States', state_code: 'NY', start_date: '2026-03-05', end_date: '2026-03-06' },
  { city: 'Paris', country: 'France', start_date: '2026-03-09', end_date: '2026-03-10', source: 'google_calendar' },
];
const rows = buildDayRecord(trips, '2026-03-07', { from: '2026-02-28', to: '2026-03-11' });

assert.equal(rows.length, 12);
assert.deepEqual(rows[0], { date: '2026-02-28', country: '', countryCode: '', state: '', city: '', source: '', basis: 'Unknown' });
assert.equal(rows[1].countryCode, 'IL');
assert.equal(rows[1].source, 'Google Calendar');
assert.equal(rows[1].basis, 'Logged');
assert.equal(rows[4].city, 'Tel Aviv-Yafo'); // Mar 4: gap
assert.match(rows[4].basis, /^Assumed/);
assert.equal(rows[5].state, 'NY');
assert.equal(rows[5].source, 'Added by hand');
assert.equal(rows[9].basis, 'Planned'); // Mar 9 is after today
assert.equal(rows[10].countryCode, 'FR');
assert.equal(rows[11].basis, 'Unknown'); // after the last planned trip

const { countries, states } = summarize(rows);
assert.deepEqual(countries.map((c) => [c.code, c.days]), [['IL', 4], ['US', 4], ['FR', 2], ['', 2]]);
assert.deepEqual(states, [{ state: 'NY', days: 4 }]);

// A place with no code is still a place, not a day that wasn't logged.
assert.deepEqual(
  summarize([{ country: '', countryCode: '' }, { country: '', countryCode: '' }, { country: 'Atlantis', countryCode: '' }]).countries.map((c) => [c.name, c.days]),
  [['Atlantis', 1], ['', 2]],
);

// Days in a row in one place are one stay, even when some are assumed.
assert.deepEqual(groupStays(rows).map((s) => [s.from, s.to, s.days, s.city, s.assumed, s.planned]), [
  ['2026-02-28', '2026-02-28', 1, '', 0, 0],
  ['2026-03-01', '2026-03-04', 4, 'Tel Aviv-Yafo', 1, 0],
  ['2026-03-05', '2026-03-08', 4, 'New York', rows.slice(5, 9).filter((r) => r.basis.startsWith('Assumed')).length, rows.slice(5, 9).filter((r) => r.basis === 'Planned').length],
  ['2026-03-09', '2026-03-10', 2, 'Paris', 0, 2],
  ['2026-03-11', '2026-03-11', 1, '', 0, 0],
]);
assert.equal(groupStays(rows).reduce((n, s) => n + s.days, 0), rows.length);
// Days backed up by a photo say so; a photo somewhere else that day doesn't count.
const proven = buildDayRecord([...trips, { city: 'Rome', country: 'Italy', start_date: '2026-03-01', end_date: '2026-03-01', source: 'iphone_photos' }],
  '2026-03-07', { from: '2026-03-01', to: '2026-03-05' },
  [{ date: '2026-03-01', region: 'IT' }, { date: '2026-03-02', region: 'IL' }, { date: '2026-03-03', region: 'JO' }, { date: '2026-03-05', region: 'US-NY' }]);
assert.deepEqual(proven.map((r) => r.source), ['iPhone photos', 'Google Calendar, photo', 'Google Calendar', 'Google Calendar', 'Added by hand, photo']);

const csv = dayRecordCSV(rows);
assert.equal(csv.split('\r\n')[0], '"Date","Country","Country code","US state","City","Source","Basis"');
assert.equal(csv.split('\r\n')[2], '"2026-03-01","Israel","IL","","Tel Aviv-Yafo","Google Calendar","Logged"');
assert.equal(dayRecordCSV([{ date: '2026-01-01', city: 'Say "hi"', basis: 'Logged' }]).split('\r\n')[1], '"2026-01-01","","","","Say ""hi""","","Logged"');

// The PDF builds.
const file = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const font = (name) => file(`public/fonts/${name}.ttf`).toString('binary');
const assets = {
  fonts: { sans: font('Inter-Regular'), semibold: font('Inter-SemiBold'), serif: font('InstrumentSerif-Regular'), hebrew: font('NotoSansHebrew-Regular') },
  logo: { data: new Uint8Array(file('public/waldo-logo.png')), ratio: 930 / 283 },
  shapes: JSON.parse(file('src/content/travelShapes.json')),
};
const year = buildDayRecord(trips, '2026-03-07', { from: '2026-01-01', to: '2026-12-31' });
const doc = await dayRecordPDF({ rows: year, from: '2026-01-01', to: '2026-12-31', name: 'Test', generated: '2026-03-07', assets,
  rules: [{ id: 'il-183', label: 'Israel: 183 days', used: 4, planned: 0, limit: 183, note: '178 more days in Israel this year stays under 183' }] });
assert.equal(doc.getNumberOfPages(), 2); // cover, then month by month, rules and stays
if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, Buffer.from(doc.output('arraybuffer')));

// One day with nothing logged still makes a report, and a Hebrew name gets its own font.
const empty = buildDayRecord([], '2026-01-01', { from: '2026-01-01', to: '2026-01-01' });
assert.equal((await dayRecordPDF({ rows: empty, from: '2026-01-01', to: '2026-01-01', assets })).getNumberOfPages(), 2);
assert.deepEqual(scriptsNeeded(empty, 'דנה כהן'), ['hebrew']);
assert.deepEqual(scriptsNeeded(rows, 'Dana Cohen'), []);
assert.deepEqual(scriptsNeeded(rows, 'Dana Cohen', 'zh'), ['chinese']);

console.log('day record: ok');
