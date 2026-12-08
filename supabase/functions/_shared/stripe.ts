// Minimal Stripe client for the billing functions (REST over fetch; no SDK).
//
// Function secrets (supabase secrets set ...):
//   STRIPE_SECRET_KEY              sk_live_... / sk_test_...
//   STRIPE_WEBHOOK_SECRET          whsec_... from the webhook endpoint
//   STRIPE_PRICE_PLUS_MONTHLY      price_... ($6 / month)
//   STRIPE_PRICE_PLUS_YEARLY       price_... ($49 / year)
// Waldo Pro has one price per volume step and interval, found by its lookup
// key: waldo_pro_<emails>_<month|year>, e.g. waldo_pro_10000_month (PRO_VOLUMES
// in _shared/plans.js). STRIPE_PRICE_PRO_MONTHLY / _YEARLY, if set, stand in
// for the smallest step.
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

export async function stripe(method: 'GET' | 'POST', path: string, params: Record<string, unknown> = {}): Promise<Json> {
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

export type Tier = 'plus' | 'pro';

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
  if (!price) throw new Error(`Billing is not set up yet (${name} is missing).`);
  return price;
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

/** Creates the user's Stripe customer the first time they check out. */
export async function ensureCustomer(db: Json, user: Json): Promise<string> {
  if (user.stripe_customer_id) return user.stripe_customer_id;
  const customer = await stripe('POST', '/customers', {
    email: user.email,
    name: user.display_name || user.full_name || undefined,
    metadata: { waldo_user_id: user.id },
  });
  const { error } = await db.from('users').update({ stripe_customer_id: customer.id }).eq('id', user.id);
  if (error) throw new Error(error.message);
  return customer.id;
}
