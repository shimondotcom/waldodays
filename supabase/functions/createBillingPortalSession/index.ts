// Opens the Stripe customer portal (change card, switch monthly/yearly,
// cancel, invoices). Returns { url }. Turn the portal on in Stripe:
// Settings -> Billing -> Customer portal.
import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';
import { stripe } from '../_shared/stripe.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.stripe_customer_id) {
      return Response.json({ error: "You don't have a subscription yet." }, { status: 400 });
    }
    const session = await stripe('POST', '/billing_portal/sessions', {
      customer: user.stripe_customer_id,
      return_url: `${SITE_URL}/Profile`,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error('[createBillingPortalSession]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
