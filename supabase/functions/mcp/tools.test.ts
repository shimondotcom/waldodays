// Run: deno test supabase/functions/mcp/tools.test.ts
import { assert, assertEquals, assertThrows } from 'jsr:@std/assert@1';
import { callTool as realCallTool, todayIn, ToolError, type WaldoData } from './tools.ts';

// deno-lint-ignore no-explicit-any
const callTool = (...args: Parameters<typeof realCallTool>): any => realCallTool(...args);

const NOW = new Date('2026-06-10T12:00:00Z');

const data: WaldoData = {
  user: { name: 'Alex', timezone: 'Europe/Lisbon', home_city: 'Tel Aviv', home_country: 'Israel' },
  trips: [
    { city: 'Rome', country: 'Italy', country_code: 'IT', start_date: '2026-05-01', end_date: '2026-05-20', visibility: 'connections' },
    { city: 'Paris', country: 'France', country_code: 'FR', start_date: '2026-05-20', end_date: '2026-06-12', visibility: 'public' },
    { city: 'Secret Beach', country: 'Greece', country_code: 'GR', start_date: '2026-06-10', end_date: '2026-06-11', visibility: 'private' },
    { city: 'Berlin', country: 'Germany', country_code: 'DE', start_date: '2026-07-01', end_date: '2026-07-05', visibility: 'connections' },
  ],
  people: [
    { name: 'Maya', home: { city: 'Lisboa', country: 'Portugal' }, trips: [] },
    { name: 'Noa', home: { city: 'Zürich', country: 'Switzerland' }, trips: [] },
    { name: 'Sam', home: null, trips: [
      { city: 'Berlin', country: 'Germany', start_date: '2026-07-03', end_date: '2026-07-09', visibility: 'public' },
      { city: 'Berlin', country: 'Germany', start_date: '2026-07-01', end_date: '2026-07-02', visibility: 'private' },
    ] },
  ],
};

Deno.test('todayIn uses the time zone and survives bad zones', () => {
  assertEquals(todayIn('Pacific/Kiritimati', new Date('2026-06-10T23:00:00Z')), '2026-06-11');
  assertEquals(todayIn('Not/AZone', NOW), '2026-06-10');
  assertEquals(todayIn(null, NOW), '2026-06-10');
});

Deno.test('current location never reveals a private trip', () => {
  const r = callTool('get_current_location', {}, data, NOW);
  assertEquals(r.status, 'on_a_trip');
  assertEquals(r.current_stay?.city, 'Paris');
  assertEquals(r.current_stay?.days_left, 2);
  assertEquals(r.next_trip?.city, 'Berlin');
  assertEquals(r.next_trip?.starts_in_days, 21);
  assert(!JSON.stringify(r).includes('Secret'));
});

Deno.test('current location without a trip today', () => {
  const r = callTool('get_current_location', {}, data, new Date('2026-06-20T12:00:00Z'));
  assertEquals(r.status, 'no_trip_logged_for_today');
  assertEquals(r.current_stay, null);
  assertEquals(r.last_trip?.city, 'Paris');
  assertEquals(r.home_base?.city, 'Tel Aviv');
});

Deno.test('list_trips filters and orders', () => {
  const up = callTool('list_trips', {}, data, NOW);
  assertEquals(up.trips.map((t: { city: string }) => t.city), ['Paris', 'Berlin']);
  const past = callTool('list_trips', { when: 'past', limit: 1 }, data, NOW);
  assertEquals(past.trips.map((t: { city: string }) => t.city), ['Rome']);
  assertEquals(past.total, 1);
  const all = callTool('list_trips', { when: 'all', limit: 999 }, data, NOW);
  assertEquals(all.total, 3);
});

Deno.test('find_people matches places ignoring case and accents, and trips by date', () => {
  const lisbon = callTool('find_people', { city: 'Lisboa' }, data, NOW);
  assertEquals(lisbon.people.map((p: { name: string }) => p.name), ['Maya']);
  assertEquals(callTool('find_people', { city: 'zurich' }, data, NOW).people[0].name, 'Noa');
  const portugal = callTool('find_people', { country: 'portugal' }, data, NOW);
  assertEquals(portugal.count, 1);
  const berlinEarly = callTool('find_people', { city: 'Berlin', from_date: '2026-07-01', to_date: '2026-07-02' }, data, NOW);
  assertEquals(berlinEarly.count, 0, 'private trip must not show');
  const berlin = callTool('find_people', { city: 'berlin', from_date: '2026-07-01', to_date: '2026-07-05' }, data, NOW);
  assertEquals(berlin.people.map((p: { name: string }) => p.name), ['Sam']);
  assertThrows(() => callTool('find_people', { from_date: '2026-07-05', to_date: '2026-07-01' }, data, NOW), ToolError);
});

Deno.test('days by country counts each day once, newest trip wins, private included', () => {
  const r = callTool('get_days_by_country', { year: 2026 }, data, NOW);
  // Rome May 1-19 (May 20 goes to Paris) = 19; Paris May 20-Jun 9 = 21 (Jun 10 is Greece, newer); Greece Jun 10 = 1.
  const days = Object.fromEntries(r.countries.map((c: { country_code: string; days: number }) => [c.country_code, c.days]));
  assertEquals(days, { FR: 21, IT: 19, GR: 1 });
  assertEquals(r.counted_through, '2026-06-10');
  assertEquals(r.total_days, 161);
  assertEquals(r.unaccounted_days, 161 - 41);
  const future = callTool('get_days_by_country', { year: 2030 }, data, NOW);
  assertEquals(future.countries.length, 0);
  const last183 = callTool('get_days_by_country', { period: 'last_183_days' }, data, NOW);
  assertEquals(last183.total_days, 183);
});
