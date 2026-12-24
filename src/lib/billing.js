import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';

import { FREE_CONNECTION_LIMIT, MAX_CONNECTIONS } from '../../supabase/functions/_shared/plans.js';
import { t } from '@/lib/i18n';

export {
  BILLING_ENABLED, FREE_CONNECTION_LIMIT, FREE_FEATURES, MAX_CONNECTIONS, PAID_FEATURES, PLAN_FEATURES, PRICES, PRO_ENABLED, PRO_FEATURES,
  PRO_PRICES, PRO_VOLUMES, TRIAL_DAYS, canUse, connectionLimit, isPro, isSubscribed, isTrialing, monthlyEmailQuota,
  peopleCeiling, planName, pricesFor, proVolume, proVolumeFor,
} from '../../supabase/functions/_shared/plans.js';

/**
 * Sends the signed-in user to Stripe Checkout for Waldo Plus or Pro. A Plus
 * subscriber moving to Pro is switched in place (prorated) and comes straight
 * back to their profile.
 */
export async function startCheckout(interval = 'year', tier = 'plus', emails) {
  try {
    const { data } = await waldo.functions.invoke('createCheckoutSession', { interval, tier, ...(emails ? { emails } : {}) });
    window.location.href = data.url;
  } catch (err) {
    toast.error(err.message || t('Couldn\'t start checkout'));
    throw err;
  }
}

/** Opens Stripe's billing portal (card, plan switch, cancel, invoices). */
export async function openBillingPortal() {
  try {
    const { data } = await waldo.functions.invoke('createBillingPortalSession');
    window.location.href = data.url;
  } catch (err) {
    toast.error(err.message || t('Couldn\'t open billing'));
    throw err;
  }
}

/** True for the database error raised when a Free user goes past the people limit. */
export function isPlanLimitError(err) {
  const msg = err?.response?.data?.error || err?.message || '';
  return msg.includes('Free plan includes up to');
}

/** True for the database error raised at the hard ceiling (any plan). */
export function isMaxConnectionsError(err) {
  const msg = err?.response?.data?.error || err?.message || '';
  return /share with up to [\d,]+ people/.test(msg);
}

/** Toast for the hard ceiling (500, or more on a big Pro volume). */
export function maxConnectionsToast(err) {
  const msg = err?.response?.data?.error || err?.message || '';
  const n = msg.match(/share with up to ([\d,]+) people/)?.[1] || MAX_CONNECTIONS;
  toast.error(t('You can share with up to {n} people.', { n }), {
    description: t('Remove someone to add someone new.'),
  });
}

/** Toast for the Free plan's people limit, with a link to pricing. */
export function planLimitToast() {
  toast.error(t('The Free plan includes up to {limit} people.', { limit: FREE_CONNECTION_LIMIT }), {
    description: t('Upgrade to Waldo Plus to share with up to {limit}.', { limit: MAX_CONNECTIONS }),
    action: { label: t('See plans'), onClick: () => { window.location.href = '/pricing'; } },
  });
}
