// node --experimental-strip-types scripts/test-github-location.mjs
// Checks the GitHub part of supabase/functions/_shared/workStatus.ts against a
// stand-in for GitHub and the database.
import assert from 'node:assert/strict';

globalThis.Deno = { env: { get: (k) => ({ GITHUB_CLIENT_ID: 'Iv1.test', GITHUB_CLIENT_SECRET: 'shh' })[k] } };
const { authorizationUrl, clearStatus, exchangeCode, isConfigured, revoke, statusFor, syncConnection } =
  await import('../supabase/functions/_shared/workStatus.ts');

const HOUR = 60 * 60 * 1000;
const at = (ms) => new Date(Date.now() + ms).toISOString();
const place = { city: 'Tel Aviv-Yafo', country: 'Israel', country_code: 'IL' };

let row;
let calls;
let reply;
globalThis.fetch = async (url, init = {}) => {
  const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body && Object.fromEntries(init.body);
  calls.push({ url: String(url), method: init.method, body, auth: init.headers?.Authorization });
  const [status, data] = reply(String(url), body);
  return new Response(status === 204 ? null : JSON.stringify(data), { status });
};
const db = {
  from: () => ({
    update: (values) => ({ eq: async () => { Object.assign(row, values); return { error: null }; } }),
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...row } }) }) }),
  }),
};
const github = (url) => {
  if (url.endsWith('/access_token')) return [200, { access_token: 'new', refresh_token: 'r2', expires_in: 28800 }];
  if (url.endsWith('/grant')) return [204];
  return [200, { id: 42, login: 'miguel' }];
};
const setup = (values = {}) => {
  row = {
    id: 'c1', provider: 'github', status: 'active', auto_sync: true, access_token: 'old', refresh_token: 'r1',
    token_expires_at: at(4 * HOUR), last_synced_status: null, ...values,
  };
  calls = [];
  reply = github;
  return { ...row };
};

assert.equal(isConfigured('github'), true);
assert.equal(statusFor('github', place).text, 'Tel Aviv-Yafo, Israel');

const url = new URL(await authorizationUrl('github', 's.github', 'verifier'));
assert.equal(url.origin + url.pathname, 'https://github.com/login/oauth/authorize');
assert.equal(url.searchParams.get('scope'), 'user');
assert.equal(url.searchParams.get('code_challenge').length, 43);
assert.match(url.searchParams.get('redirect_uri'), /\/status\/callback$/);

setup();
const account = await exchangeCode('github', 'code', 'verifier');
assert.equal(account.account_name, 'miguel');
assert.equal(account.external_user_id, '42');
assert.equal(calls[0].body.code_verifier, 'verifier');

// A new city: only the location is sent.
let result = await syncConnection(db, setup(), place);
assert.equal(result.status, 'synced');
assert.deepEqual(calls.map((c) => [c.method, c.url, c.body]), [['PATCH', 'https://api.github.com/user', { location: 'Tel Aviv-Yafo, Israel' }]]);
assert.equal(row.last_synced_status, 'Tel Aviv-Yafo, Israel');

// Same city: GitHub isn't called.
result = await syncConnection(db, setup({ last_synced_status: 'Tel Aviv-Yafo, Israel', token_expires_at: at(-24 * HOUR) }), place);
assert.equal(result.status, 'unchanged');
assert.equal(calls.length, 0);

// Same city for two months: renews the tokens before GitHub drops them.
result = await syncConnection(db, setup({ last_synced_status: 'Tel Aviv-Yafo, Israel', token_expires_at: at(-61 * 24 * HOUR) }), place);
assert.equal(result.status, 'synced');
assert.equal(row.refresh_token, 'r2');
assert.equal(calls[1].auth, 'Bearer new');

// Another run used the refresh token first: use what it saved.
const stale = setup({ token_expires_at: at(-HOUR) });
row = { ...row, access_token: 'theirs', refresh_token: 'r9', token_expires_at: at(8 * HOUR) };
reply = (u) => (u.endsWith('/access_token') ? [200, { error: 'bad_refresh_token' }] : github(u));
assert.equal((await syncConnection(db, stale, place)).status, 'synced');
assert.equal(calls[1].auth, 'Bearer theirs');

// Waldo was removed on GitHub.
const removed = setup();
reply = () => [401, { message: 'Bad credentials' }];
await assert.rejects(syncConnection(db, removed, place));
assert.equal(row.status, 'revoked');
assert.match(row.last_sync_error, /Connect it again/);

// Anything else is tried again next hour.
const refused = setup();
reply = () => [403, { message: 'Resource not accessible by integration' }];
await assert.rejects(syncConnection(db, refused, place), /not accessible/);
assert.equal(row.status, 'error');

// Disconnecting leaves the profile alone and removes Waldo's access.
const leaving = setup();
await clearStatus(db, leaving);
await revoke(db, leaving);
assert.deepEqual(calls.map((c) => [c.method, c.url]), [['DELETE', 'https://api.github.com/applications/Iv1.test/grant']]);

console.log('github location: ok');
