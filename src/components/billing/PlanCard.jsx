import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  BILLING_ENABLED, FREE_CONNECTION_LIMIT, MAX_CONNECTIONS, PRICES, PRO_ENABLED, PRO_PRICES, TRIAL_DAYS, isPro, isSubscribed, isTrialing,
  openBillingPortal, planName, proVolume, startCheckout,
} from '@/lib/billing';

/** Plan & billing section of the Profile page. */
export default function PlanCard({ user }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const subscribed = isSubscribed(user);
  const trialOffered = TRIAL_DAYS > 0 && !user?.stripe_subscription_id;

  // Back from Stripe Checkout: the webhook can take a few seconds to switch
  // the plan, so refresh the user until it shows up.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('billing') !== 'success') return;
    window.history.replaceState(null, '', window.location.pathname);
    toast.success(params.get('tier') === 'pro' ? 'Welcome to Waldo Pro! Connect your domain below.' : 'Welcome to Waldo Plus!');
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      if (tries >= 6) clearInterval(timer);
    }, 2500);
    return () => clearInterval(timer);
  }, [queryClient]);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch {
      setBusy(null);
    }
  };

  const periodEnd = user?.plan_current_period_end ? new Date(user.plan_current_period_end).toLocaleDateString() : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan &amp; billing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!BILLING_ENABLED && !subscribed ? (
          <div className="flex items-start gap-3">
            <span className="inline-flex w-9 h-9 shrink-0 items-center justify-center rounded-full bg-brand/10"><Sparkles className="w-4 h-4 text-brand" /></span>
            <div>
              <p className="font-semibold text-ink">Beta</p>
              <p className="text-sm text-gray-600 mt-0.5 leading-relaxed">
                Everything{PRO_ENABLED ? ', Plus and Pro included,' : ', Plus included,'} is free while Waldo is in beta. After the beta, Free stays free for
                up to {FREE_CONNECTION_LIMIT} people, and Plus is ${PRICES.year} a year or ${PRICES.month} a month
                {TRIAL_DAYS > 0 ? `, with a ${TRIAL_DAYS}-day trial` : ''}. We'll email you before anything changes.
              </p>
              <Link to="/pricing" className="mt-2 inline-flex text-xs font-medium text-brand hover:underline">See pricing</Link>
              {user?.role === 'admin' && (
                // Admins only: a Stripe test-mode checkout while billing is off.
                // createCheckoutSession refuses it unless the Stripe key is a test key.
                <div className="mt-3 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs text-amber-800">Admin: try checkout with Stripe test mode (card 4242 4242 4242 4242).</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => run('test-plus', () => startCheckout('month'))} disabled={!!busy}>
                      {busy === 'test-plus' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Test Plus checkout'}
                    </Button>
                    {PRO_ENABLED && (
                      <Button size="sm" variant="outline" onClick={() => run('test-pro', () => startCheckout('month', 'pro'))} disabled={!!busy}>
                        {busy === 'test-pro' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Test Pro checkout'}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : subscribed ? (
          <>
            <div className="flex items-center gap-3">
              <span className="inline-flex w-9 h-9 items-center justify-center rounded-full bg-brand/10"><Sparkles className="w-4 h-4 text-brand" /></span>
              <div>
                <p className="font-semibold text-ink">
                  Waldo {planName(user)}{proVolume(user) ? ` · ${proVolume(user).emails.toLocaleString('en-US')} emails a month` : ''}{isTrialing(user) ? ' · trial' : ''}{user.plan_interval ? `, billed ${user.plan_interval === 'year' ? 'yearly' : 'monthly'}` : ''}
                </p>
                {periodEnd && (
                  <p className="text-sm text-gray-500">
                    {isTrialing(user)
                      ? (user.plan_cancel_at_period_end ? `Trial ends on ${periodEnd}, no charge` : `Trial ends on ${periodEnd}, then your first payment`)
                      : `${user.plan_cancel_at_period_end ? 'Ends' : 'Renews'} on ${periodEnd}`}
                    {user.plan_status === 'past_due' && <span className="text-amber-700"> · payment failed, please update your card</span>}
                  </p>
                )}
              </div>
            </div>
            {PRO_ENABLED && !isPro(user) && BILLING_ENABLED && (
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-sm font-medium text-ink">Send from your own domain with Pro</p>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Updates from you@updates.yourname.com, with links on your domain. ${PRO_PRICES.year} a year or ${PRO_PRICES.month} a month; you only pay the difference.
                </p>
                <Button
                  className="mt-3 bg-ink hover:bg-ink/85 text-paper"
                  onClick={() => run('pro', () => startCheckout(user.plan_interval === 'month' ? 'month' : 'year', 'pro'))}
                  disabled={!!busy}
                >
                  {busy === 'pro' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Upgrade to Pro'}
                </Button>
              </div>
            )}
            <Button variant="outline" onClick={() => run('portal', openBillingPortal)} disabled={!!busy}>
              {busy === 'portal' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Manage billing'}
            </Button>
          </>
        ) : (
          <>
            <div>
              <p className="font-semibold text-ink">Free</p>
              <p className="text-sm text-gray-500 mt-0.5 leading-relaxed">
                Photo updates, calendar sync and arrival emails to up to {FREE_CONNECTION_LIMIT} people.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm font-medium text-ink">
                {trialOffered ? `Try Waldo Plus free for ${TRIAL_DAYS} days` : 'Waldo Plus: every day, every country'}
              </p>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                Days per country and US state for visas and tax, up to {MAX_CONNECTIONS} people, the delivery report and nudges.
                {trialOffered ? " You won't be charged if you cancel before the trial ends." : ''}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => run('year', () => startCheckout('year'))} disabled={!!busy} className="bg-brand hover:bg-brand-dark">
                  {busy === 'year' ? <Loader2 className="w-4 h-4 animate-spin" /> : `$${PRICES.year} / year`}
                </Button>
                <Button variant="outline" onClick={() => run('month', () => startCheckout('month'))} disabled={!!busy}>
                  {busy === 'month' ? <Loader2 className="w-4 h-4 animate-spin" /> : `$${PRICES.month} / month`}
                </Button>
                <Link to="/pricing" className="self-center text-xs font-medium text-gray-600 hover:text-ink ml-1">See pricing</Link>
              </div>
            </div>
            {user?.stripe_customer_id && (
              <button onClick={() => run('portal', openBillingPortal)} className="text-xs text-gray-500 hover:text-ink underline">
                Past invoices
              </button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
