import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import Stripe from 'npm:stripe@14';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));

    // Only look up the customer for the authenticated user's email
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });

    if (customers.data.length === 0) {
      return Response.json({ status: 'none', subscription: null });
    }

    const customerId = customers.data[0].id;
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 1,
      expand: ['data.latest_invoice'],
    });

    if (subscriptions.data.length === 0) {
      return Response.json({ status: 'none', subscription: null });
    }

    const sub = subscriptions.data[0];

    // Fetch last 5 invoices for this customer only
    const invoices = await stripe.invoices.list({ customer: customerId, limit: 5 });

    const now = Math.floor(Date.now() / 1000);
    const is_in_trial = sub.status === 'trialing' || (sub.trial_end && sub.trial_end > now && sub.status !== 'active');

    return Response.json({
      status: sub.status,
      trial_end: sub.trial_end,
      is_in_trial: is_in_trial,
      is_subscribed: sub.status === 'active' || is_in_trial,
      current_period_end: sub.current_period_end,
      cancel_at_period_end: sub.cancel_at_period_end,
      invoices: invoices.data.map(inv => ({
        id: inv.id,
        date: inv.created,
        amount: inv.amount_paid,
        currency: inv.currency,
        status: inv.status,
        pdf: inv.invoice_pdf,
      })),
    });
  } catch (error) {
    console.error('Subscription status error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});