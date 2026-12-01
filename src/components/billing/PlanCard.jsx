import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BILLING_ENABLED, FOUNDING_PRICES, FREE_CONNECTION_LIMIT, PLUS_PRICES, isPlus, openBillingPortal, startCheckout } from '@/lib/billing';

/** Plan & billing section of the Profile page. */
export default function PlanCard({ user }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const plus = isPlus(user);
  const prices = user?.founding_member ? FOUNDING_PRICES : PLUS_PRICES;

  // Back from Stripe Checkout: the webhook can take a few seconds to switch
  // the plan, so refresh the user until it shows up.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('billing') !== 'success') return;
    window.history.replaceState(null, '', window.location.pathname);
    toast.success('Welcome to Waldo Plus!');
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan &amp; billing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!BILLING_ENABLED && !plus ? (
          <div className="flex items-start gap-3">
            <span className="inline-flex w-9 h-9 shrink-0 items-center justify-center rounded-full bg-brand/10"><Sparkles className="w-4 h-4 text-brand" /></span>
            <div>
              <p className="font-semibold text-ink">Beta · founding member</p>
              <p className="text-sm text-gray-600 mt-0.5 leading-relaxed">
                Everything is included free while Waldo is in beta, including the delivery report, nudges and
                unlimited people. When Plus launches, you'll get the founding price: ${FOUNDING_PRICES.year}/year
                or ${FOUNDING_PRICES.month}/month.
              </p>
              <Link to="/pricing" className="mt-2 inline-flex text-xs font-medium text-brand hover:underline">See pricing</Link>
            </div>
          </div>
        ) : plus ? (
          <>
            <div className="flex items-center gap-3">
              <span className="inline-flex w-9 h-9 items-center justify-center rounded-full bg-brand/10"><Sparkles className="w-4 h-4 text-brand" /></span>
              <div>
                <p className="font-semibold text-ink">Waldo Plus{user.plan_interval ? `, billed ${user.plan_interval === 'year' ? 'yearly' : 'monthly'}` : ''}</p>
                {user.plan_current_period_end && (
                  <p className="text-sm text-gray-500">
                    {user.plan_cancel_at_period_end ? 'Ends' : 'Renews'} on {new Date(user.plan_current_period_end).toLocaleDateString()}
                    {user.plan_status === 'past_due' && <span className="text-amber-700"> · payment failed, please update your card</span>}
                  </p>
                )}
              </div>
            </div>
            <Button variant="outline" onClick={() => run('portal', openBillingPortal)} disabled={!!busy}>
              {busy === 'portal' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Manage billing'}
            </Button>
          </>
        ) : (
          <>
            <div>
              <p className="font-semibold text-ink">Free{user?.founding_member ? ' · founding member' : ''}</p>
              <p className="text-sm text-gray-500 mt-0.5">
                Every update goes to everyone you add, up to {FREE_CONNECTION_LIMIT} people.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm font-medium text-ink">Waldo Plus: know exactly who got it</p>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                Unlimited people, delivered and seen for every update, and nudges for anyone who missed one
                {user?.founding_member ? '. Founding member price, for as long as you stay subscribed.' : ', plus the days per country calendar.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => run('year', () => startCheckout('year'))} disabled={!!busy} className="bg-brand hover:bg-brand-dark">
                  {busy === 'year' ? <Loader2 className="w-4 h-4 animate-spin" /> : `$${prices.year} / year`}
                </Button>
                <Button variant="outline" onClick={() => run('month', () => startCheckout('month'))} disabled={!!busy}>
                  {busy === 'month' ? <Loader2 className="w-4 h-4 animate-spin" /> : `$${prices.month} / month`}
                </Button>
                <Link to="/pricing" className="self-center text-xs font-medium text-gray-600 hover:text-ink ml-1">Compare plans</Link>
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
