// Waldo's pricing: one source of truth for the pricing page, the app and the
// edge functions. Prices are what we display; the actual charge is the Stripe
// price configured in the edge function secrets (see README "Billing"), so
// keep the two in step when changing a price.
//
// There is no free plan. Waldo is one paid plan (stored as users.plan = 'plus'
// for historical reasons, shown as "Waldo") with a short trial that needs a
// card up front and turns into a paid subscription unless cancelled. Without
// an active subscription (or trial) an account is read-only: trips and data
// stay and can be exported, but no updates go out, calendars don't sync and
// nobody new can be added.
//
// Priced to sit well under the dedicated day counters (Bounded Premium is
// $69/year) while also doing the arrival emails.

// The billing switch. While false (the beta), nobody is charged and everyone
// has full access; checkout is closed. To launch: set this to true AND turn on
// the database side with a migration
//   create or replace function public.waldo_billing_enabled() returns boolean
//     language sql immutable as $$ select true $$;
// then set up Stripe (README "Billing"). Beta members then start a trial like
// everyone else.
export const BILLING_ENABLED = false;

// Days of trial at checkout (card required; Stripe charges when it ends unless
// cancelled). Set to 0 for no trial. Only one trial per account.
export const TRIAL_DAYS = 14;

// Hard ceiling on people per account, whether or not billing is on. Updates go
// to people who didn't sign up themselves, so this guards against someone
// importing a huge list (spam reports would hurt delivery for every Waldo
// user). Enforced by the database trigger in 20261206000001_paid_only.sql;
// keep the number in step.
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

/** True when the account is fully usable: during the beta, or with a subscription. */
export function hasAccess(user) {
  return !BILLING_ENABLED || isSubscribed(user);
}

/** Every feature needs access; there are no per-feature tiers. */
export function canUse(user, _feature) {
  return hasAccess(user);
}

// What a subscription includes (pricing page, profile).
export const FEATURES = [
  'Google Calendar sync: trips found for you',
  'Days per country and US state, for visas and tax',
  `Arrival emails to up to ${MAX_CONNECTIONS} people, from your name`,
  'Delivery report: delivered and seen, per person',
  'Nudge friends who missed an update',
  'Friends-in-town alerts and home bases',
  'Embed your current city on your site',
  'Export your data any time',
];
