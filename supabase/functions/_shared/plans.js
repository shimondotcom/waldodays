// Waldo's plans: one source of truth for the pricing page, the app and the
// edge functions. Prices are what we display; the actual charge is the Stripe
// price configured in the edge function secrets (see README "Billing"), so
// keep the two in step when changing a price.
//
// The principle behind the split: delivery is never paywalled. Every update
// goes to everyone you added on every plan, and problems with delivery
// (bounces, spam reports) are always shown. Plus pays for knowing *how* it
// landed, for a bigger list, and later for extra channels (SMS, WhatsApp).

// The billing switch. While false (the beta), everyone gets every feature
// free, there's no people limit, checkout is closed and everyone who signs up
// is a founding member (they keep the calendar and embed on Free afterwards;
// there is no founding price). To launch Plus: set this to true AND turn on the
// database side with a migration
//   create or replace function public.waldo_billing_enabled() returns boolean
//     language sql immutable as $$ select true $$;
//   alter table public.users alter column founding_member set default false;
// (see 20261201000004_delivery_and_billing.sql), then set up Stripe (README "Billing").
export const BILLING_ENABLED = false;

export const FREE_CONNECTION_LIMIT = 25;

// Hard ceiling on people per account, on every plan and whether or not
// billing is on. Updates go to people who didn't sign up themselves, so this
// guards against someone importing a huge list (spam reports would hurt
// delivery for every Waldo user). Enforced by the database trigger in
// 20261201000005_free_limit_25.sql; keep the number in step.
export const MAX_CONNECTIONS = 500;

export const PLUS_PRICES = {
  month: 6, // USD per month
  year: 48, // USD per year
};

/** True when the user has an active Plus subscription. */
export function isPlus(user) {
  return user?.plan === 'plus';
}

/**
 * Features that differ between plans. Founding members (joined during the
 * beta) keep the features they already had on Free.
 */
export function canUse(user, feature) {
  if (!BILLING_ENABLED || isPlus(user)) return true;
  switch (feature) {
    case 'delivery_insights': // delivered / opened per person, nudges
    case 'unlimited_connections':
      return false;
    case 'residency_stats': // days per country, calendar
    case 'embed':
      return !!user?.founding_member;
    default:
      return true;
  }
}

export const PLAN_FEATURES = [
  // [label, free, plus]  (true / false / text)
  ['Unlimited photo and trip updates', true, true],
  ['Email delivery, from your name', true, true],
  ['Replies go straight to you', true, true],
  ['Bounce and spam alerts', true, true],
  ['People you can share with', `Up to ${FREE_CONNECTION_LIMIT}`, `Up to ${MAX_CONNECTIONS}`],
  ['Same-city alerts and home bases', true, true],
  ['Export your data any time', true, true],
  ['Delivery report: delivered and seen, per person', false, true],
  ['Nudge friends who missed an update', false, true],
  ['Days per country calendar (visas, tax)', false, true],
  ['Embed your current city on your site', false, true],
  ['Text and WhatsApp delivery', false, 'Coming soon'],
];
