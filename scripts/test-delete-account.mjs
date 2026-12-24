// node scripts/test-delete-account.mjs   (Node 22.18+ runs the TypeScript directly)
// Checks what deleting an account does outside Waldo (closeAccounts.ts), against
// stand-ins for Stripe, Google, Slack, GitHub, X and the database. No network.
import assert from 'node:assert/strict';

const env = {
  STRIPE_SECRET_KEY: 'sk_test_fake', X_CLIENT_ID: 'x', X_CLIENT_SECRET: 'shh',
  GITHUB_CLIENT_ID: 'gh', GITHUB_CLIENT_SECRET: 'shh',
};
globalThis.Deno = { env: { get: (k) => env[k] } };
const { closeAccounts } = await import('../supabase/functions/_shared/closeAccounts.ts');

let calls;
let tables;
let subscriptions;
let stripeError;
globalThis.fetch = async (url, init = {}) => {
  const call = `${init.method || 'GET'} ${String(url).split('?')[0]}`;
  calls.push({ call, url: String(url), body: String(init.body || '') });
  const reply = (status, data) => new Response(status === 204 ? null : JSON.stringify(data), { status });
  if (String(url).startsWith('https://api.stripe.com/')) {
    if (stripeError) return reply(400, { error: { message: stripeError } });
    if (init.method === 'DELETE') return reply(200, { status: 'canceled' });
    return reply(200, { data: subscriptions });
  }
  if (String(url).endsWith('/grant')) return reply(204);
  return reply(200, { ok: true, profile: { status_text: 'Tel Aviv, Israel', status_emoji: ':flag-il:' } });
};
const db = {
  from: (table) => ({
    select: () => ({ eq: async (column, value) => ({ data: tables[table].filter((r) => r[column] === value), error: null }) }),
    delete: () => ({
      eq: async (column, value) => {
        tables[table] = tables[table].filter((r) => r[column] !== value);
        return { error: null };
      },
    }),
    update: () => ({ eq: async () => ({ error: null }) }),
  }),
};
const later = new Date(Date.now() + 4 * 3600_000).toISOString();
const setup = () => {
  calls = [];
  stripeError = null;
  subscriptions = [{ id: 'sub_1', status: 'active' }];
  const mine = { user_id: 'u1', access_token: 'at', refresh_token: 'rt', token_expires_at: later };
  tables = {
    calendar_connections: [{ ...mine, id: 'cal' }, { ...mine, id: 'cal-other', user_id: 'u2' }],
    status_connections: [
      { ...mine, id: 'slack', provider: 'slack', last_synced_status: 'Tel Aviv, Israel' },
      { ...mine, id: 'github', provider: 'github' },
      { ...mine, id: 'slack-other', provider: 'slack', user_id: 'u2' },
    ],
    twitter_connections: [{ ...mine, id: 'x', refresh_token: 'x-rt' }, { ...mine, id: 'x-other', user_id: 'u2' }],
  };
};
const did = (call) => calls.some((c) => c.call === call);
const left = () => Object.values(tables).flat().map((r) => r.id).sort();
const user = { id: 'u1', stripe_customer_id: 'cus_1' };

// Everything goes, and only this person's.
setup();
await closeAccounts(db, user);
assert.match(calls[0].url, /\/v1\/subscriptions\?customer=cus_1/); // Stripe comes first
assert.ok(did('DELETE https://api.stripe.com/v1/subscriptions/sub_1'));
assert.ok(did('POST https://oauth2.googleapis.com/revoke'));
assert.ok(did('POST https://slack.com/api/auth.revoke'));
assert.ok(did('DELETE https://api.github.com/applications/gh/grant'));
assert.match(calls.find((c) => c.call === 'POST https://api.x.com/2/oauth2/revoke').body, /token=x-rt/);
assert.deepEqual(left(), ['cal-other', 'slack-other', 'x-other']);

// Every open subscription is cancelled, one that already expired is left.
setup();
subscriptions = [{ id: 'sub_1', status: 'trialing' }, { id: 'sub_2', status: 'past_due' }, { id: 'sub_3', status: 'incomplete_expired' }];
await closeAccounts(db, user);
assert.deepEqual(calls.filter((c) => c.call.startsWith('DELETE https://api.stripe')).map((c) => c.call.split('/').at(-1)), ['sub_1', 'sub_2']);

// Stripe can't cancel: stop, with nothing touched.
setup();
stripeError = 'Something went wrong';
await assert.rejects(closeAccounts(db, user), /Something went wrong/);
assert.equal(left().length, 7);
assert.equal(calls.length, 1);

// A customer Stripe doesn't know has nothing to cancel.
setup();
stripeError = "No such customer: 'cus_1'";
await closeAccounts(db, user);
assert.equal(left().length, 3);

// Never paid: Stripe isn't called, and needn't be set up.
setup();
delete env.STRIPE_SECRET_KEY;
await closeAccounts(db, { id: 'u1' });
assert.ok(!calls.some((c) => c.url.includes('stripe')));
assert.equal(left().length, 3);

console.log('delete account: ok');
