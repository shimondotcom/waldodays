// Creates Waldo's Stripe products and prices (and optionally the webhook
// endpoint), matching supabase/functions/_shared/plans.js. Safe to run again:
// a price whose lookup key already exists with the right amount is left alone.
//
//   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs
//   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs --webhook https://<ref>.supabase.co/functions/v1/stripeWebhook
//
// Refuses a live key unless you pass --live. The key is read from the
// environment only; never put it in a file in this repository.
import { PRICES, PRO_VOLUMES } from '../supabase/functions/_shared/plans.js';

const args = process.argv.slice(2);
const live = args.includes('--live');
const webhookUrl = args.includes('--webhook') ? args[args.indexOf('--webhook') + 1] : null;
const key = process.env.STRIPE_SECRET_KEY || '';

if (!/^(sk|rk)_(test|live)_/.test(key)) {
  console.error('Set STRIPE_SECRET_KEY to a Stripe secret key (sk_test_...).');
  process.exit(1);
}
if (key.includes('_live_') && !live) {
  console.error('That is a live key. Pass --live if you really mean to create live prices.');
  process.exit(1);
}

const WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
];

function encode(params, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const name = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') out.push(...encode(v, name));
    else out.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

async function stripe(method, path, params = {}) {
  const body = encode(params).join('&');
  const url = `https://api.stripe.com/v1${path}${method === 'GET' && body ? `?${body}` : ''}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'POST' ? body : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || `Stripe ${path} failed (${res.status})`);
  return json;
}

async function ensureProduct(id, name, description) {
  const existing = await stripe('GET', `/products/${id}`).catch(() => null);
  if (existing) return existing.id;
  const created = await stripe('POST', '/products', { id, name, description });
  console.log(`Created product ${name} (${created.id})`);
  return created.id;
}

async function ensurePrice(product, lookupKey, dollars, interval, nickname) {
  const amount = Math.round(dollars * 100);
  const found = await stripe('GET', '/prices', { 'lookup_keys[]': lookupKey, active: 'true', limit: 1 });
  const current = found.data[0];
  if (current && current.unit_amount === amount && current.recurring?.interval === interval && current.currency === 'usd') {
    console.log(`  ok       ${lookupKey.padEnd(28)} ${current.id}`);
    return current.id;
  }
  // New or changed: create it and move the lookup key over (the old price keeps
  // charging existing subscribers until you migrate them).
  const created = await stripe('POST', '/prices', {
    product,
    currency: 'usd',
    unit_amount: amount,
    recurring: { interval },
    lookup_key: lookupKey,
    transfer_lookup_key: 'true',
    nickname,
  });
  console.log(`  ${current ? 'replaced' : 'created '} ${lookupKey.padEnd(28)} ${created.id}`);
  return created.id;
}

const mode = key.includes('_test_') ? 'TEST' : 'LIVE';
console.log(`Stripe ${mode} mode\n`);

const plus = await ensureProduct('waldo_plus', 'Waldo Plus', 'Days per country and US state, up to 500 people, delivery report, nudges and the embed.');
console.log('Waldo Plus');
await ensurePrice(plus, 'waldo_plus_month', PRICES.month, 'month', 'Plus monthly');
await ensurePrice(plus, 'waldo_plus_year', PRICES.year, 'year', 'Plus yearly');

const pro = await ensureProduct('waldo_pro', 'Waldo Pro', 'Everything in Plus, plus your own domain.');
console.log('Waldo Pro');
for (const v of PRO_VOLUMES) {
  await ensurePrice(pro, `waldo_pro_${v.emails}_month`, v.month, 'month', `Pro ${v.emails} monthly`);
  await ensurePrice(pro, `waldo_pro_${v.emails}_year`, v.year, 'year', `Pro ${v.emails} yearly`);
}

if (webhookUrl) {
  const endpoints = await stripe('GET', '/webhook_endpoints', { limit: 100 });
  const existing = endpoints.data.find((e) => e.url === webhookUrl);
  if (existing) {
    await stripe('POST', `/webhook_endpoints/${existing.id}`, { enabled_events: WEBHOOK_EVENTS });
    console.log(`\nWebhook ${existing.id} already exists; events updated. Its signing secret is in the Stripe dashboard.`);
  } else {
    const created = await stripe('POST', '/webhook_endpoints', { url: webhookUrl, enabled_events: WEBHOOK_EVENTS, description: 'Waldo: keeps users.plan in sync' });
    console.log(`\nCreated webhook ${created.id}. Set its signing secret (shown once):`);
    console.log(`  supabase secrets set STRIPE_WEBHOOK_SECRET=${created.secret}`);
  }
}

console.log(`\nNext: supabase secrets set STRIPE_SECRET_KEY=<this key>${webhookUrl ? '' : ' STRIPE_WEBHOOK_SECRET=whsec_...'}`);
console.log('and turn on the customer portal (Settings -> Billing -> Customer portal) in this mode.');
