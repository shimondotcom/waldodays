import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import Stripe from 'npm:stripe@14';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));

    // Fetch all subscriptions
    let trialing = 0;
    let active = 0;
    let pastDue = 0;
    let canceled = 0;
    let unpaid = 0;

    let hasMore = true;
    let startingAfter = undefined;

    while (hasMore) {
      const params = { limit: 100, expand: [] };
      if (startingAfter) params.starting_after = startingAfter;

      const subs = await stripe.subscriptions.list(params);

      for (const sub of subs.data) {
        if (sub.status === 'trialing') trialing++;
        else if (sub.status === 'active') active++;
        else if (sub.status === 'past_due') pastDue++;
        else if (sub.status === 'canceled') canceled++;
        else if (sub.status === 'unpaid') unpaid++;
      }

      hasMore = subs.has_more;
      if (hasMore && subs.data.length > 0) {
        startingAfter = subs.data[subs.data.length - 1].id;
      }
    }

    return Response.json({
      trialing,
      active,
      pastDue,
      canceled,
      unpaid,
      totalPaying: active,
      totalNonConverted: trialing + pastDue + unpaid,
    });
  } catch (error) {
    console.error('Subscription stats error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});