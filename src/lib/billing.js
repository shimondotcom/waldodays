import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';

import { MAX_CONNECTIONS } from '../../supabase/functions/_shared/plans.js';

export {
  BILLING_ENABLED, FEATURES, MAX_CONNECTIONS, PRICES, TRIAL_DAYS, canUse, hasAccess, isSubscribed, isTrialing,
} from '../../supabase/functions/_shared/plans.js';

/** Sends the signed-in user to Stripe Checkout for a Waldo subscription. */
export async function startCheckout(interval = 'year') {
  try {
    const { data } = await waldo.functions.invoke('createCheckoutSession', { interval });
    window.location.href = data.url;
  } catch (err) {
    toast.error(err.message || "Couldn't start checkout");
    throw err;
  }
}

/** Opens Stripe's billing portal (card, plan switch, cancel, invoices). */
export async function openBillingPortal() {
  try {
    const { data } = await waldo.functions.invoke('createBillingPortalSession');
    window.location.href = data.url;
  } catch (err) {
    toast.error(err.message || "Couldn't open billing");
    throw err;
  }
}

/** True for the database error raised when someone without a subscription adds people. */
export function isPlanLimitError(err) {
  const msg = err?.response?.data?.error || err?.message || '';
  return msg.includes('Subscribe to Waldo to add people');
}

/** True for the database error raised at the hard ceiling (any plan). */
export function isMaxConnectionsError(err) {
  const msg = err?.response?.data?.error || err?.message || '';
  return msg.includes(`share with up to ${MAX_CONNECTIONS} people`);
}

/** Toast for the hard ceiling. */
export function maxConnectionsToast() {
  toast.error(`You can share with up to ${MAX_CONNECTIONS} people.`, {
    description: 'Remove someone to add someone new.',
  });
}

/** Toast for adding people without a subscription, with a link to pricing. */
export function planLimitToast() {
  toast.error('Subscribe to Waldo to add people.', {
    description: 'Your subscription has ended. Everything you added is still here.',
    action: { label: 'See plans', onClick: () => { window.location.href = '/pricing'; } },
  });
}
