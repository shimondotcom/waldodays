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
// Waldo Pro (users.plan = 'pro'): a volume-priced tier above Plus. It was built
// around sending from your own domain; that feature has been removed, so Pro is
// switched off (PRO_ENABLED) until it has something of its own to offer.

// Emails to your people. Waldo is a personal days tracker now, not a way to
// email people who never signed up for it. While false, nothing is emailed to
// connections: photo updates, nudges, "Send to more
// people" and the Sunday reminder to post (invites have their own switch below). People you add are still saved, and everything else (sign-in, your own
// account emails) still sends.
// Checked by _shared/updates.ts, inviteUser, sendPhotoUpdate and sendWeeklyReminders.
export const CONTACT_EMAILS_ENABLED = false;

// Trip arrival emails ("Miguel is in Lisbon") to the people in your People tab,
// including people who subscribed on your public profile. These go out even
// while CONTACT_EMAILS_ENABLED is false; photo updates, nudges, invites and the
// Sunday reminder stay off. Imported contacts who were never added to People
// aren't connections, so they get nothing.
// Checked by _shared/updates.ts (sendTripUpdate).
export const TRIP_EMAILS_ENABLED = true;

// The one-time invite email when you add someone to People by hand or from your
// contacts: why they're getting it, that they'll hear when you land somewhere,
// and what Waldo is (a days tracker). Without it, the first thing a person
// added to People would get is an arrival email out of the blue. On even while
// CONTACT_EMAILS_ENABLED is false. Checked by inviteUser.
export const INVITE_EMAILS_ENABLED = true;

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

// Waldo Pro is switched off: hidden from pricing and the profile, and never
// sold at checkout. The volume pricing and billing code stay.
export const PRO_ENABLED = false;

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

// Waldo Pro comes in sending volumes: emails a month, picked with the slider
// on the pricing page. Each step also raises the people ceiling, since that is
// what makes more email possible (a weekly update to `people` is about
// people x 4.3 emails a month).
//
// Cost basis: Resend charges $0.35-0.90 per 1,000 emails depending on plan
// (overage on the entry plans is the worst case, $0.90), plus a little
// storage egress for the photos when emails are opened. Budget $1 per 1,000.
// Prices are 3.5-6x that worst case (70-85% gross margin there; ~90% at
// Resend's volume rates). Yearly is 20% off, like Plus. Keep in step with the
// Stripe prices (lookup keys waldo_pro_<emails>_<month|year>, README
// "Billing") and with waldo_pro_people_limit() in the database.
export const PRO_VOLUMES = [
  { emails: 2500, people: 500, month: 15, year: 144 },
  { emails: 10000, people: 2500, month: 49, year: 470 },
  { emails: 25000, people: 6000, month: 99, year: 950 },
  { emails: 50000, people: 12000, month: 199, year: 1910 },
  { emails: 100000, people: 25000, month: 349, year: 3350 },
];

/** Starting Pro prices (the smallest volume). */
export const PRO_PRICES = { month: PRO_VOLUMES[0].month, year: PRO_VOLUMES[0].year };

/** The Pro volume step for a number of emails a month (the smallest one that covers it). */
export function proVolumeFor(emails) {
  const n = Number(emails) || 0;
  return PRO_VOLUMES.find((v) => v.emails >= n) || PRO_VOLUMES[PRO_VOLUMES.length - 1];
}

/** The user's Pro volume step, or null when they aren't on Pro. */
export function proVolume(user) {
  if (!isPro(user)) return null;
  return proVolumeFor(user?.pro_monthly_emails || PRO_VOLUMES[0].emails);
}

/**
 * Emails a month the user's plan covers, or null for no monthly cap (Free and
 * Plus are bounded by their people limits instead; nothing is capped in beta).
 */
export function monthlyEmailQuota(user) {
  if (!BILLING_ENABLED) return null;
  return proVolume(user)?.emails ?? null;
}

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

/** The hard ceiling on people for this user: MAX_CONNECTIONS, or more on a big Pro volume. */
export function peopleCeiling(user) {
  return BILLING_ENABLED && isPro(user) ? Math.max(MAX_CONNECTIONS, proVolume(user).people) : MAX_CONNECTIONS;
}

/** How many people the user's updates can go to. */
export function connectionLimit(user) {
  if (BILLING_ENABLED && isPro(user)) return Math.max(MAX_CONNECTIONS, proVolume(user).people);
  return !BILLING_ENABLED || isSubscribed(user) ? MAX_CONNECTIONS : FREE_CONNECTION_LIMIT;
}

/** Paid features. Everything not listed here is on Free. */
const PAID = new Set([
  'residency_stats', // days per country and US state
  'delivery_insights', // delivered / seen per person, nudges
  'embed',
]);

/** Pro-only features (none while Pro is off). */
const PRO = new Set([]);

export function canUse(user, feature) {
  if (PRO.has(feature) && !PRO_ENABLED) return false;
  if (!BILLING_ENABLED) return true;
  if (PRO.has(feature)) return isPro(user);
  return isSubscribed(user) || !PAID.has(feature);
}

// What each plan lists. Waldo is a days tracker now (Dec 2026): Free finds and
// keeps your trips, Plus counts them against the rules.
export const FREE_FEATURES = [
  'Google Calendar sync: trips found for you',
  'Add and fix trips by hand',
  'Share your current city: public page and X bio',
  'Export your data any time',
];

export const PAID_FEATURES = [
  'Everything in Free',
  'Days per country and US state, any year or rolling window',
  'Tax and visa rules: Israel 183 and 425, FEIE 330, US substantial presence, Schengen',
  'Days left, counting the trips you have planned',
  'Embed your current city on your site',
];

export const PRO_FEATURES = [
  'Everything in Plus',
  'Pick your volume: 2,500 to 100,000 emails a month',
];

const ALL_PLAN_FEATURES = [
  // [label, free, plus, pro]  (true / false / text)
  ['Google Calendar sync: trips found for you', true, true, true],
  ['Add and fix trips by hand', true, true, true],
  ['Share your current city (public page, X bio)', true, true, true],
  ['Export your data any time', true, true, true],
  ['Days per country and US state', false, true, true],
  ['Tax and visa rules with days left', false, true, true],
  ['Planned trips counted ahead', false, true, true],
  ['Embed your current city on your site', false, true, true],
];

// The comparison table: [label, free, plus, pro], or [label, free, plus] while Pro is off.
export const PLAN_FEATURES = PRO_ENABLED
  ? ALL_PLAN_FEATURES
  : ALL_PLAN_FEATURES.filter(([, free, plus]) => free !== false || plus !== false).map(([label, free, plus]) => [label, free, plus]);
