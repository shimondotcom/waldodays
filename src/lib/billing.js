import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';

import { FREE_CONNECTION_LIMIT, MAX_CONNECTIONS } from '../../supabase/functions/_shared/plans.js';

export {
  BILLING_ENABLED, FREE_CONNECTION_LIMIT, MAX_CONNECTIONS, PLUS_PRICES, PLAN_FEATURES, canUse, isPlus,
} from '../../supabase/functions/_shared/plans.js';

/** Sends the signed-in user to Stripe Checkout for Plus. */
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

/** True for the database error raised when a Free user goes past the people limit. */
export function isPlanLimitError(err) {
  const msg = err?.response?.data?.error || err?.message || '';
  return msg.includes('Free plan includes up to');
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

/** Toast for the people limit, with a link to pricing. */
export function planLimitToast() {
  toast.error(`The Free plan includes up to ${FREE_CONNECTION_LIMIT} people.`, {
    description: 'Upgrade to Waldo Plus to share with everyone.',
    action: { label: 'See plans', onClick: () => { window.location.href = '/pricing'; } },
  });
}
