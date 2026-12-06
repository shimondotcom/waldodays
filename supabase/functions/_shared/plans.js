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
// 20261206000012_free_limit_150.sql when adding people, and when sending (only the
// first FREE_CONNECTION_LIMIT people added get updates); keep the number in step.
export const FREE_CONNECTION_LIMIT = 150;

// Hard ceiling on people per account, on every plan and whether or not billing
// is on. Updates go to people who didn't sign up themselves, so this guards
// against someone importing a huge list (spam reports would hurt delivery for
// every Waldo user). Enforced by the same trigger; keep the number in step.
export const MAX_CONNECTIONS = 500;

export const PRICES = {
  month: 6, // USD per month
  year: 49, // USD per year
};

/** True when the user has an active subscription (including a trial). */
export function isSubscribed(user) {
  return user?.plan === 'plus';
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

export function canUse(user, feature) {
  return !BILLING_ENABLED || isSubscribed(user) || !PAID.has(feature);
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

export const PLAN_FEATURES = [
  // [label, free, plus]  (true / false / text)
  ['Photo updates, from your name', true, true],
  ['Google Calendar sync: trips found for you', true, true],
  ['Arrival emails, from your name', true, true],
  ['People you can share with', `Up to ${FREE_CONNECTION_LIMIT}`, `Up to ${MAX_CONNECTIONS}`],
  ['Replies go straight to you', true, true],
  ['Bounce and spam alerts', true, true],
  ['Friends-in-town alerts and home bases', true, true],
  ['Export your data any time', true, true],
  ['Days per country and US state (visas, tax)', false, true],
  ['Delivery report: delivered and seen, per person', false, true],
  ['Nudge friends who missed an update', false, true],
  ['Embed your current city on your site', false, true],
];
