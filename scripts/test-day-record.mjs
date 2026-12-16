// Checks the day-by-day export: node scripts/test-day-record.mjs
import assert from 'node:assert/strict';
import { buildDayRecord, dayRecordCSV, dayRecordPDF, summarize } from '../src/lib/dayRecord.js';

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

const csv = dayRecordCSV(rows);
assert.equal(csv.split('\r\n')[0], '"Date","Country","Country code","US state","City","Source","Basis"');
assert.equal(csv.split('\r\n')[2], '"2026-03-01","Israel","IL","","Tel Aviv-Yafo","Google Calendar","Logged"');
assert.equal(dayRecordCSV([{ date: '2026-01-01', city: 'Say "hi"', basis: 'Logged' }]).split('\r\n')[1], '"2026-01-01","","","","Say ""hi""","","Logged"');

// The PDF builds, across several pages for a full year.
const year = buildDayRecord(trips, '2026-03-07', { from: '2026-01-01', to: '2026-12-31' });
const doc = await dayRecordPDF({ rows: year, from: '2026-01-01', to: '2026-12-31', name: 'Test', generated: '2026-03-07',
  rules: [{ id: 'il-183', label: 'Israel: 183 days', used: 4, planned: 0, limit: 183, note: '178 more days in Israel this year stays under 183' }] });
assert.ok(doc.getNumberOfPages() >= 6);
if (process.env.PDF_OUT) (await import('node:fs')).writeFileSync(process.env.PDF_OUT, Buffer.from(doc.output('arraybuffer')));

console.log('day record: ok');
