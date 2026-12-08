// Starts a Stripe Checkout for Waldo Plus or Pro (with a trial the first time).
// Body: { interval: 'month' | 'year', tier?: 'plus' | 'pro', emails?: number }.
// emails: the Pro volume step (PRO_VOLUMES in _shared/plans.js).
// Returns { url } to redirect to. The plan is switched on by stripeWebhook.
//
// Someone already subscribed who moves up to Pro or changes their Pro volume is
// switched in place (Stripe prorates the difference); the url is then their profile.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';
import { ensureCustomer, priceFor, stripe } from '../_shared/stripe.ts';
import { BILLING_ENABLED, PRO_VOLUMES, TRIAL_DAYS } from '../_shared/plans.js';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    if (!BILLING_ENABLED) {
      return Response.json({ error: 'Waldo is free while in beta. Paid plans launch after the beta.' }, { status: 403 });
    }

    const { interval, tier = 'plus', emails } = await req.json().catch(() => ({}));
    if (interval !== 'month' && interval !== 'year') {
      return Response.json({ error: 'interval must be month or year' }, { status: 400 });
    }
    if (tier !== 'plus' && tier !== 'pro') {
      return Response.json({ error: 'tier must be plus or pro' }, { status: 400 });
    }
    const volume = tier === 'pro' ? PRO_VOLUMES.find((v) => v.emails === Number(emails ?? PRO_VOLUMES[0].emails)) : null;
    if (tier === 'pro' && !volume) {
      return Response.json({ error: `emails must be one of ${PRO_VOLUMES.map((v) => v.emails).join(', ')}` }, { status: 400 });
    }
    if (tier === 'plus' && user.plan !== 'free') {
      return Response.json({ error: `You're already on ${user.plan === 'pro' ? 'Pro' : 'Plus'}. Manage it from your profile.` }, { status: 400 });
    }

    const price = await priceFor(user, interval, tier, volume?.emails);

    // Already subscribed (Plus -> Pro, or a different Pro volume): swap the
    // price on the existing subscription.
    if (user.plan !== 'free' && user.stripe_subscription_id) {
      const subscription = await stripe('GET', `/subscriptions/${user.stripe_subscription_id}`);
      const item = subscription.items?.data?.[0];
      if (item?.price?.id === price) {
        return Response.json({ error: "That's already your plan. Manage it from your profile." }, { status: 400 });
      }
      if (item) {
        await stripe('POST', `/subscriptions/${subscription.id}`, {
          items: { 0: { id: item.id, price } },
          proration_behavior: 'create_prorations',
          cancel_at_period_end: false,
        });
        // stripeWebhook (customer.subscription.updated) switches users.plan to 'pro'.
        return Response.json({ url: `${SITE_URL}/Profile?billing=success&tier=pro` });
      }
    }

    const customer = await ensureCustomer(getServiceClient(), user);
    const session = await stripe('POST', '/checkout/sessions', {
      mode: 'subscription',
      customer,
      client_reference_id: user.id,
      line_items: { 0: { price, quantity: 1 } },
      allow_promotion_codes: true,
      // One trial per account: not for anyone who has subscribed before.
      subscription_data: {
        metadata: { waldo_user_id: user.id },
        trial_period_days: TRIAL_DAYS > 0 && !user.stripe_subscription_id ? TRIAL_DAYS : undefined,
      },
      payment_method_collection: 'always', // card up front, charged when the trial ends
      metadata: { waldo_user_id: user.id },
      success_url: `${SITE_URL}/Profile?billing=success&tier=${tier}`,
      cancel_url: `${SITE_URL}/pricing?billing=cancelled`,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error('[createCheckoutSession]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
