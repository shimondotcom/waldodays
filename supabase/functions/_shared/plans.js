// Waldo's plans: one source of truth for the pricing page, the app and the
// edge functions. Prices are what we display; the actual charge is the Stripe
// price configured in the edge function secrets (see README "Billing"), so
// keep the two in step when changing a price.
//
// Freemium. Free keeps the growth loop open: photo updates and arrival emails
// go to the people you choose (up to FREE_CONNECTION_LIMIT, enough for most
// people's whole circle), and every one of those emails introduces Waldo. The
// paid plan (stored
// as users.plan = 'plus' for historical reasons, shown as "Waldo Plus") is for
// people who need the record: days per country and US state for visas and tax,
// a bigger list, the delivery report and nudges, and the embed. It starts with
// a trial (card up front, charged when it ends unless cancelled).
//
// Priced well under the dedicated day counters (Bounded Premium is $69/year)
// while also doing the arrival emails.
//
// Waldo Pro (users.plan = 'pro') is everything in Plus plus your own domain:
// updates come from you@updates.yourdomain.com and their links open on that
// domain, with "Powered by Waldo" at the bottom (_shared/customDomains.ts).

// The billing switch. While false (the beta), nobody is charged, everyone has
// every feature and checkout is closed. To launch: set this to true AND turn on
// the database side with a migration
//   create or replace function public.waldo_billing_enabled() returns boolean
//     language sql immutable as $$ select true $$;
// then set up Stripe (README "Billing").
export const BILLING_ENABLED = false;

// Days of trial at checkout (card required; Stripe charges when it ends unless
// cancelled). Set to 0 for no trial. Only one trial per account.
export const TRIAL_DAYS = 14;

// People a Free account can share with. Enforced by the database trigger in
// 20261210000001_free_limit_50.sql when adding people, and when sending (only the
// first FREE_CONNECTION_LIMIT people added get updates); keep the number in step.
export const FREE_CONNECTION_LIMIT = 50;

// Hard ceiling on people per account, on every plan and whether or not billing
// is on. Updates go to people who didn't sign up themselves, so this guards
// against someone importing a huge list (spam reports would hurt delivery for
// every Waldo user). Enforced by the same trigger; keep the number in step.
export const MAX_CONNECTIONS = 500;

export const PRICES = {
  month: 6, // USD per month
  year: 49, // USD per year
};

// Waldo Pro. Stripe prices: STRIPE_PRICE_PRO_MONTHLY / STRIPE_PRICE_PRO_YEARLY.
export const PRO_PRICES = {
  month: 15,
  year: 144,
};

/** Display prices for a tier ('plus' or 'pro'). */
export function pricesFor(tier) {
  return tier === 'pro' ? PRO_PRICES : PRICES;
}

/** True when the user has an active subscription (Plus or Pro, including a trial). */
export function isSubscribed(user) {
  return user?.plan === 'plus' || user?.plan === 'pro';
}

/** True when the user is on Waldo Pro. */
export function isPro(user) {
  return user?.plan === 'pro';
}

/** The user's plan name for display: 'Free', 'Plus' or 'Pro'. */
export function planName(user) {
  return isPro(user) ? 'Pro' : isSubscribed(user) ? 'Plus' : 'Free';
}

/** True when the user's trial is running. */
export function isTrialing(user) {
  return isSubscribed(user) && user?.plan_status === 'trialing';
}

/** How many people the user's updates can go to. */
export function connectionLimit(user) {
  return !BILLING_ENABLED || isSubscribed(user) ? MAX_CONNECTIONS : FREE_CONNECTION_LIMIT;
}

/** Paid features. Everything not listed here is on Free. */
const PAID = new Set([
  'residency_stats', // days per country and US state
  'delivery_insights', // delivered / seen per person, nudges
  'embed',
]);

/** Pro-only features. */
const PRO = new Set([
  'custom_domain', // send from and link to your own domain
]);

export function canUse(user, feature) {
  if (!BILLING_ENABLED) return true;
  if (PRO.has(feature)) return isPro(user);
  return isSubscribed(user) || !PAID.has(feature);
}

export const FREE_FEATURES = [
  `Photo updates to up to ${FREE_CONNECTION_LIMIT} people, from your name`,
  'Google Calendar sync: trips found for you',
  `Arrival emails to up to ${FREE_CONNECTION_LIMIT} people, from your name`,
  'Replies go straight to you',
  'Bounce and spam alerts',
  'Friends-in-town alerts and home bases',
  'Export your data any time',
];

export const PAID_FEATURES = [
  'Everything in Free',
  'Days per country and US state, for visas and tax',
  `Share with up to ${MAX_CONNECTIONS} people`,
  'Delivery report: delivered and seen, per person',
  'Nudge friends who missed an update',
  'Embed your current city on your site',
];

export const PRO_FEATURES = [
  'Everything in Plus',
  'Your own domain, like updates.yourname.com',
  'Updates come from you@updates.yourname.com, not Waldo',
  'Links open on your domain: your page, your replies',
  'Guided DNS setup, checked for you',
];

export const PLAN_FEATURES = [
  // [label, free, plus, pro]  (true / false / text)
  ['Photo updates, from your name', true, true, true],
  ['Google Calendar sync: trips found for you', true, true, true],
  ['Arrival emails, from your name', true, true, true],
  ['People you can share with', `Up to ${FREE_CONNECTION_LIMIT}`, `Up to ${MAX_CONNECTIONS}`, `Up to ${MAX_CONNECTIONS}`],
  ['Replies go straight to you', true, true, true],
  ['Bounce and spam alerts', true, true, true],
  ['Friends-in-town alerts and home bases', true, true, true],
  ['Export your data any time', true, true, true],
  ['Days per country and US state (visas, tax)', false, true, true],
  ['Delivery report: delivered and seen, per person', false, true, true],
  ['Nudge friends who missed an update', false, true, true],
  ['Embed your current city on your site', false, true, true],
  ['Emails from your own domain', false, false, true],
  ['Links open on your own domain', false, false, true],
];
