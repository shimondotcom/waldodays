// Minimal Stripe client for the billing functions (REST over fetch; no SDK).
//
// Function secrets (supabase secrets set ...):
//   STRIPE_SECRET_KEY              sk_live_... / sk_test_...
//   STRIPE_WEBHOOK_SECRET          whsec_... from the webhook endpoint
// Prices are found by lookup key, so no price IDs need to be configured:
//   Waldo Plus: waldo_plus_<month|year>
//   Waldo Pro:  waldo_pro_<emails>_<month|year>, e.g. waldo_pro_10000_month
//               (one per volume step, PRO_VOLUMES in _shared/plans.js)
// `node scripts/stripe-setup.mjs` creates them all. Optional overrides:
// STRIPE_PRICE_PLUS_MONTHLY / _YEARLY (price_... for Plus) and
// STRIPE_PRICE_PRO_MONTHLY / _YEARLY (the smallest Pro step).
// Display prices live in _shared/plans.js; keep them in step.

// deno-lint-ignore no-explicit-any
type Json = any;

function encode(params: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof value === 'object') {
      out.push(...encode(value as Record<string, unknown>, name));
    } else {
      out.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
    }
  }
  return out;
}

export async function stripe(method: 'GET' | 'POST' | 'DELETE', path: string, params: Record<string, unknown> = {}): Promise<Json> {
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) throw new Error('Billing is not set up yet (STRIPE_SECRET_KEY is missing).');
  const body = encode(params).join('&');
  const url = `https://api.stripe.com/v1${path}${method === 'GET' && body ? `?${body}` : ''}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: method === 'POST' ? body : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || `Stripe ${path} failed (${res.status})`);
  return json;
}

/** True when the configured key is a test-mode key (no real money moves). */
export function isTestMode(): boolean {
  return /^(sk|rk)_test_/.test(Deno.env.get('STRIPE_SECRET_KEY') || '');
}

export type Tier = 'plus' | 'pro';

export const plusLookupKey = (interval: 'month' | 'year') => `waldo_plus_${interval}`;
export const proLookupKey = (emails: number, interval: 'month' | 'year') => `waldo_pro_${emails}_${interval}`;

/**
 * The Stripe price to charge (the same for everyone). For Pro, `emails` is the
 * volume step (PRO_VOLUMES[].emails).
 */
export async function priceFor(_user: Json, interval: 'month' | 'year', tier: Tier = 'plus', emails = 2500): Promise<string> {
  if (tier === 'pro') {
    const key = proLookupKey(emails, interval);
    const found = await stripe('GET', '/prices', { 'lookup_keys[]': key, active: 'true', limit: 1 }).catch(() => null);
    const id = found?.data?.[0]?.id;
    if (id) return id;
    const fallback = emails === 2500 ? Deno.env.get(`STRIPE_PRICE_PRO_${interval === 'year' ? 'YEARLY' : 'MONTHLY'}`) : null;
    if (fallback) return fallback;
    throw new Error(`Billing is not set up yet (no active Stripe price with lookup key ${key}).`);
  }
  const name = `STRIPE_PRICE_PLUS_${interval === 'year' ? 'YEARLY' : 'MONTHLY'}`;
  const price = Deno.env.get(name);
  if (price) return price;
  const key = plusLookupKey(interval);
  const found = await stripe('GET', '/prices', { 'lookup_keys[]': key, active: 'true', limit: 1 }).catch(() => null);
  const id = found?.data?.[0]?.id;
  if (id) return id;
  throw new Error(`Billing is not set up yet (no active Stripe price with lookup key ${key}, and ${name} is not set).`);
}

/**
 * Which plan a subscription is for, and for Pro its volume (emails a month):
 * from the price's lookup key (waldo_pro_<emails>_<interval>), else the
 * STRIPE_PRICE_PRO_* fallbacks (the smallest step), else Plus.
 */
export function tierOfSubscription(subscription: Json): { plan: Tier; emails: number | null } {
  const fallback = new Set([Deno.env.get('STRIPE_PRICE_PRO_MONTHLY'), Deno.env.get('STRIPE_PRICE_PRO_YEARLY')].filter(Boolean));
  for (const item of subscription?.items?.data ?? []) {
    const match = String(item?.price?.lookup_key || '').match(/^waldo_pro_(\d+)_/);
    if (match) return { plan: 'pro', emails: Number(match[1]) };
    if (fallback.has(item?.price?.id)) return { plan: 'pro', emails: 2500 };
  }
  return { plan: 'plus', emails: null };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Verifies the Stripe-Signature header (t=...,v1=...) against the raw body. */
export async function verifyStripeSignature(header: string | null, body: string, secret: string, toleranceSeconds = 300): Promise<boolean> {
  if (!header) return false;
  const parts = header.split(',').map((p) => p.split('='));
  const timestamp = parts.find(([k]) => k === 't')?.[1];
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!timestamp || !signatures.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSeconds) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`));
  const expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return signatures.some((sig) => timingSafeEqual(sig, expected));
}

/** True for Stripe's "No such customer / subscription" errors (e.g. a test-mode ID seen with a live key). */
export function isMissing(error: unknown): boolean {
  return /^No such /.test((error as Error)?.message || '');
}

/**
 * The user's Stripe customer, created the first time they check out. A stored
 * customer that this key can't see (a test-mode customer after switching to
 * live keys, or one deleted in Stripe) is replaced.
 */
export async function ensureCustomer(db: Json, user: Json): Promise<string> {
  if (user.stripe_customer_id) {
    const existing = await stripe('GET', `/customers/${user.stripe_customer_id}`).catch((error) => {
      if (isMissing(error)) return null;
      throw error;
    });
    if (existing && !existing.deleted) return existing.id;
  }
  const customer = await stripe('POST', '/customers', {
    email: user.email,
    name: user.display_name || user.full_name || undefined,
    metadata: { waldo_user_id: user.id },
  });
  const { error } = await db.from('users').update({ stripe_customer_id: customer.id }).eq('id', user.id);
  if (error) throw new Error(error.message);
  return customer.id;
}

/**
 * Ends every subscription the user has, right away and with nothing more to
 * pay (no refund for the rest of the period). Throws if Stripe can't do it.
 */
export async function cancelSubscriptions(user: Json) {
  if (!user.stripe_customer_id) return;
  const ignoreMissing = (error: unknown) => {
    if (!isMissing(error)) throw error;
    return null;
  };
  // Without a status, Stripe lists every subscription that isn't cancelled.
  const found = await stripe('GET', '/subscriptions', { customer: user.stripe_customer_id, limit: 100 }).catch(ignoreMissing);
  for (const subscription of found?.data ?? []) {
    if (subscription.status === 'incomplete_expired') continue; // already over
    await stripe('DELETE', `/subscriptions/${subscription.id}`).catch(ignoreMissing);
  }
}
