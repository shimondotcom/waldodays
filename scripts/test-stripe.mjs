// Checks the Stripe helpers the billing functions use: node scripts/test-stripe.mjs
// (Node 22.18+ runs the TypeScript file directly.) No network: fetch is faked.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

const env = { STRIPE_SECRET_KEY: 'sk_test_fake' };
globalThis.Deno = { env: { get: (k) => env[k] } };

const calls = [];
let respond = () => ({ data: [] });
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), method: init.method, body: init.body });
  const out = respond(String(url), init);
  const ok = !out?.error;
  return { ok, status: ok ? 200 : 404, json: async () => out };
};

const s = await import('../supabase/functions/_shared/stripe.ts');

// Signature check, as Stripe signs webhooks: HMAC-SHA256 of "<t>.<body>".
const secret = 'whsec_test';
const body = JSON.stringify({ type: 'customer.subscription.updated' });
const t = Math.floor(Date.now() / 1000);
const sig = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
assert.equal(await s.verifyStripeSignature(`t=${t},v1=${sig}`, body, secret), true);
assert.equal(await s.verifyStripeSignature(`t=${t},v1=${sig}`, body + ' ', secret), false); // body changed
assert.equal(await s.verifyStripeSignature(`t=${t},v1=${sig}`, body, 'whsec_other'), false); // wrong secret
assert.equal(await s.verifyStripeSignature(`t=${t - 3600},v1=${createHmac('sha256', secret).update(`${t - 3600}.${body}`).digest('hex')}`, body, secret), false); // too old
assert.equal(await s.verifyStripeSignature(null, body, secret), false);
assert.equal(await s.verifyStripeSignature(`t=${t},v0=abc,v1=${sig}`, body, secret), true); // other schemes ignored

// Test mode.
assert.equal(s.isTestMode(), true);
env.STRIPE_SECRET_KEY = 'sk_live_fake';
assert.equal(s.isTestMode(), false);
env.STRIPE_SECRET_KEY = 'sk_test_fake';

// Plan from a subscription's price lookup key.
const sub = (lookup_key, id = 'price_x') => ({ items: { data: [{ price: { id, lookup_key } }] } });
assert.deepEqual(s.tierOfSubscription(sub('waldo_plus_year')), { plan: 'plus', emails: null });
assert.deepEqual(s.tierOfSubscription(sub('waldo_pro_10000_month')), { plan: 'pro', emails: 10000 });
assert.deepEqual(s.tierOfSubscription(sub(null)), { plan: 'plus', emails: null });
env.STRIPE_PRICE_PRO_MONTHLY = 'price_pro_small';
assert.deepEqual(s.tierOfSubscription(sub(null, 'price_pro_small')), { plan: 'pro', emails: 2500 });
delete env.STRIPE_PRICE_PRO_MONTHLY;

// Price lookup: Plus by lookup key, or the env override.
respond = (url) => (url.includes('waldo_plus_month') ? { data: [{ id: 'price_plus_m' }] } : { data: [] });
assert.equal(await s.priceFor({}, 'month', 'plus'), 'price_plus_m');
assert.match(calls.at(-1).url, /lookup_keys%5B%5D=waldo_plus_month/);
await assert.rejects(s.priceFor({}, 'year', 'plus'), /waldo_plus_year/);
env.STRIPE_PRICE_PLUS_YEARLY = 'price_plus_y_env';
assert.equal(await s.priceFor({}, 'year', 'plus'), 'price_plus_y_env');
delete env.STRIPE_PRICE_PLUS_YEARLY;
respond = (url) => (url.includes('waldo_pro_25000_year') ? { data: [{ id: 'price_pro_25k_y' }] } : { data: [] });
assert.equal(await s.priceFor({}, 'year', 'pro', 25000), 'price_pro_25k_y');
await assert.rejects(s.priceFor({}, 'month', 'pro', 25000), /waldo_pro_25000_month/);

// Customer: reused when Stripe has it, replaced when this key can't see it.
const updates = [];
const db = { from: () => ({ update: (row) => ({ eq: async () => { updates.push(row); return { error: null }; } }) }) };
respond = (url, init) => (init.method === 'GET' ? { id: 'cus_known' } : { id: 'cus_new' });
assert.equal(await s.ensureCustomer(db, { id: 'u1', email: 'a@example.com', stripe_customer_id: 'cus_known' }), 'cus_known');
assert.equal(updates.length, 0);
respond = (url, init) => (init.method === 'GET' ? { error: { message: 'No such customer: cus_live_only' } } : { id: 'cus_new' });
assert.equal(await s.ensureCustomer(db, { id: 'u1', email: 'a@example.com', stripe_customer_id: 'cus_live_only' }), 'cus_new');
assert.deepEqual(updates.at(-1), { stripe_customer_id: 'cus_new' });
assert.match(calls.at(-1).body, /metadata%5Bwaldo_user_id%5D=u1/);
respond = (url, init) => (init.method === 'GET' ? { id: 'cus_gone', deleted: true } : { id: 'cus_new2' });
assert.equal(await s.ensureCustomer(db, { id: 'u1', email: 'a@example.com', stripe_customer_id: 'cus_gone' }), 'cus_new2');
respond = () => ({ error: { message: 'Invalid API Key provided' } });
await assert.rejects(s.ensureCustomer(db, { id: 'u1', stripe_customer_id: 'cus_x' }), /Invalid API Key/); // other errors aren't hidden

console.log('stripe helpers: ok');
