// Minimal Stripe client for the billing functions (REST over fetch; no SDK).
//
// Function secrets (supabase secrets set ...):
//   STRIPE_SECRET_KEY              sk_live_... / sk_test_...
//   STRIPE_WEBHOOK_SECRET          whsec_... from the webhook endpoint
//   STRIPE_PRICE_PLUS_MONTHLY      price_... ($4 / month)
//   STRIPE_PRICE_PLUS_YEARLY       price_... ($36 / year)
//   STRIPE_PRICE_FOUNDING_MONTHLY  price_... ($3 / month, founding members)
//   STRIPE_PRICE_FOUNDING_YEARLY   price_... ($24 / year, founding members)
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

/** The Stripe price to charge this user for the interval. */
export function priceFor(user: Json, interval: 'month' | 'year'): string {
  const founding = !!user?.founding_member;
  const name = `STRIPE_PRICE_${founding ? 'FOUNDING' : 'PLUS'}_${interval === 'year' ? 'YEARLY' : 'MONTHLY'}`;
  const price = Deno.env.get(name);
  if (!price) throw new Error(`Billing is not set up yet (${name} is missing).`);
  return price;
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
