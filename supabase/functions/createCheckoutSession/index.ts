// Starts a Stripe Checkout for Waldo Plus. Body: { interval: 'month' | 'year' }.
// Returns { url } to redirect to. The plan is switched on by stripeWebhook.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';
import { ensureCustomer, priceFor, stripe } from '../_shared/stripe.ts';
import { BILLING_ENABLED } from '../_shared/plans.js';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    if (!BILLING_ENABLED) {
      return Response.json({ error: 'Waldo is free while in beta. Plus launches after the beta.' }, { status: 403 });
    }

    const { interval } = await req.json().catch(() => ({}));
    if (interval !== 'month' && interval !== 'year') {
      return Response.json({ error: 'interval must be month or year' }, { status: 400 });
    }
    if (user.plan === 'plus') {
      return Response.json({ error: "You're already on Plus. Manage it from your profile." }, { status: 400 });
    }

    const price = priceFor(user, interval);
    const customer = await ensureCustomer(getServiceClient(), user);
    const session = await stripe('POST', '/checkout/sessions', {
      mode: 'subscription',
      customer,
      client_reference_id: user.id,
      line_items: { 0: { price, quantity: 1 } },
      allow_promotion_codes: true,
      subscription_data: { metadata: { waldo_user_id: user.id } },
      metadata: { waldo_user_id: user.id },
      success_url: `${SITE_URL}/Profile?billing=success`,
      cancel_url: `${SITE_URL}/pricing?billing=cancelled`,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error('[createCheckoutSession]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
