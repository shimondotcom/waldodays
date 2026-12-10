// Keeps users.plan in sync with Stripe subscriptions.
//
// Setup (Stripe dashboard -> Developers -> Webhooks): endpoint
//   https://<project-ref>.supabase.co/functions/v1/stripeWebhook
// with checkout.session.completed and customer.subscription.created /
// .updated / .deleted (`node scripts/stripe-setup.mjs --webhook <url>` adds it).
// Put its signing secret in STRIPE_WEBHOOK_SECRET. Test mode and live mode
// each have their own endpoint and secret.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { stripe, tierOfSubscription, verifyStripeSignature } from '../_shared/stripe.ts';

// deno-lint-ignore no-explicit-any
type Json = any;

// past_due keeps the plan while Stripe retries the card.
const PLUS_STATUSES = new Set(['active', 'trialing', 'past_due']);

async function findUser(db: Json, subscription: Json) {
  const id = subscription.metadata?.waldo_user_id;
  if (id) {
    const { data } = await db.from('users').select('*').eq('id', id).maybeSingle();
    if (data) return data;
  }
  const { data } = await db.from('users').select('*').eq('stripe_customer_id', subscription.customer).maybeSingle();
  return data;
}

async function syncSubscription(subscription: Json) {
  const db = getServiceClient();
  const user = await findUser(db, subscription);
  if (!user) {
    console.error(`[stripeWebhook] no Waldo user for subscription ${subscription.id}`);
    return;
  }
  const active = PLUS_STATUSES.has(subscription.status);
  // Ignore an old, ended subscription when the user already has a different one.
  if (!active && user.stripe_subscription_id && user.stripe_subscription_id !== subscription.id) return;

  const item = subscription.items?.data?.[0];
  const periodEnd = subscription.current_period_end ?? item?.current_period_end;
  const tier = tierOfSubscription(subscription);
  const plan = active ? tier.plan : 'free';
  const { error } = await db.from('users').update({
    plan,
    pro_monthly_emails: plan === 'pro' ? tier.emails : null,
    plan_status: subscription.status,
    plan_interval: item?.price?.recurring?.interval ?? null,
    plan_current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    plan_cancel_at_period_end: !!subscription.cancel_at_period_end,
    stripe_customer_id: subscription.customer,
    stripe_subscription_id: subscription.id,
  }).eq('id', user.id);
  if (error) throw new Error(error.message);
  console.log(`[stripeWebhook] ${user.id} -> ${plan} (${subscription.status})`);
}

serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!secret) {
    console.error('[stripeWebhook] STRIPE_WEBHOOK_SECRET is not set');
    return Response.json({ error: 'Not configured' }, { status: 500 });
  }
  const body = await req.text();
  if (!(await verifyStripeSignature(req.headers.get('stripe-signature'), body, secret))) {
    return Response.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    const event = JSON.parse(body);
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        if (session.mode === 'subscription' && session.subscription) {
          const subscription = await stripe('GET', `/subscriptions/${session.subscription}`);
          if (!subscription.metadata?.waldo_user_id && session.client_reference_id) {
            subscription.metadata = { ...subscription.metadata, waldo_user_id: session.client_reference_id };
          }
          await syncSubscription(subscription);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        // Stripe doesn't promise to deliver events in order, so write the
        // subscription as it is now rather than as this event saw it.
        const subscription = await stripe('GET', `/subscriptions/${event.data.object.id}`).catch(() => event.data.object);
        await syncSubscription(subscription);
        break;
      }
      default:
        break;
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error('[stripeWebhook]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 }); // Stripe retries
  }
});
