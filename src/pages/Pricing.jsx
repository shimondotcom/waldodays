import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Loader2, ShieldCheck } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  BILLING_ENABLED, FEATURES, PRICES, TRIAL_DAYS, isSubscribed, isTrialing, openBillingPortal, startCheckout,
} from '@/lib/billing';
import { cn } from '@/lib/utils';

const SIGN_UP = '/login?mode=signup';
const SIGN_UP_THEN_PRICING = `/login?mode=signup&next=${encodeURIComponent('/pricing')}`;

const money = (n) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

export default function Pricing() {
  const { isAuthenticated } = useAuth();
  const [interval, setBillingInterval] = useState('year');
  const [busy, setBusy] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => waldo.auth.me(),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    document.title = 'Pricing – Waldo';
    return () => { document.title = 'Waldo'; };
  }, []);

  const yearlySaving = Math.round((1 - PRICES.year / (PRICES.month * 12)) * 100);
  const subscribed = isSubscribed(user);
  // One trial per account: not for anyone who has subscribed before.
  const trialOffered = TRIAL_DAYS > 0 && !user?.stripe_subscription_id;
  const startLabel = trialOffered ? `Start your ${TRIAL_DAYS}-day trial` : 'Subscribe';

  const subscribe = async () => {
    setBusy(true);
    try {
      await startCheckout(interval);
    } catch {
      setBusy(false);
    }
  };

  const cta = () => {
    if (!BILLING_ENABLED) {
      return isAuthenticated
        ? <span className={ctaClass('muted')}>You're in the beta</span>
        : <Link to={SIGN_UP} className={ctaClass('brand')}>Join the beta <ArrowRight className="w-4 h-4" /></Link>;
    }
    if (!isAuthenticated) {
      return <Link to={SIGN_UP_THEN_PRICING} className={ctaClass('brand')}>{startLabel} <ArrowRight className="w-4 h-4" /></Link>;
    }
    if (subscribed) {
      return <button onClick={() => openBillingPortal()} className={ctaClass('outline')}>Manage billing</button>;
    }
    return (
      <button onClick={subscribe} disabled={busy} className={ctaClass('brand')}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{startLabel} <ArrowRight className="w-4 h-4" /></>}
      </button>
    );
  };

  const finePrint = !BILLING_ENABLED
    ? 'No charge during the beta.'
    : trialOffered
      ? `${TRIAL_DAYS} days to try it, then ${interval === 'year' ? `${money(PRICES.year)} a year` : `${money(PRICES.month)} a month`}. Cancel before the trial ends and you won't be charged.`
      : 'Cancel any time.';

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <header className="border-b border-gray-200/70" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="Waldo home"><Logo className="h-8" /></Link>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link to="/Location" className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">
                Open Waldo
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-gray-700 hover:text-ink px-3 py-2 rounded-full">Sign in</Link>
                <Link to={SIGN_UP} className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Intro */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 pt-16 md:pt-24 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Pricing</p>
          <h1 className="font-display text-5xl md:text-7xl leading-[1.02] mt-4">
            One plan. <em className="text-brand">Everything in it.</em>
          </h1>
          <p className="mt-6 text-lg text-gray-600 leading-relaxed">
            Days counted per country and US state, trips found in your calendar, and an email to your people
            when you land. {money(PRICES.year)} a year, less than most dedicated day counters charge for the
            counting alone. No ads, and we never sell your data.
          </p>
          {!BILLING_ENABLED && (
            <div className="mt-8 rounded-2xl border border-brand/25 bg-brand/[0.05] px-5 py-4 text-left sm:text-center">
              <p className="font-semibold text-ink">Waldo is free while in beta.</p>
              <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                Everything below is included at no charge until billing starts. We'll email you before then,
                {TRIAL_DAYS > 0 ? ` and you'll get a ${TRIAL_DAYS}-day trial to decide.` : ' so nothing is charged without you choosing to subscribe.'}
              </p>
            </div>
          )}

          <div className="mt-10 inline-flex rounded-full border border-gray-200 bg-surface p-1" role="radiogroup" aria-label="Billing period">
            {[['month', 'Monthly'], ['year', 'Yearly']].map(([value, label]) => (
              <button
                key={value}
                role="radio"
                aria-checked={interval === value}
                onClick={() => setBillingInterval(value)}
                className={cn(
                  'px-5 py-2 rounded-full text-sm font-medium transition-colors',
                  interval === value ? 'bg-ink text-paper' : 'text-gray-600 hover:text-ink',
                )}
              >
                {label}
                {value === 'year' && <span className={cn('ml-1.5 text-xs', interval === value ? 'text-paper/70' : 'text-brand')}>save {yearlySaving}%</span>}
              </button>
            ))}
          </div>
        </section>

        {/* Plan */}
        <section className="max-w-xl mx-auto px-4 sm:px-6 py-12">
          <div className="relative rounded-3xl border-2 border-brand bg-surface p-7 md:p-9 flex flex-col shadow-[0_24px_60px_-36px_rgb(var(--brand)/0.6)]">
            {TRIAL_DAYS > 0 && (
              <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
                {!BILLING_ENABLED ? 'Free during the beta' : `${TRIAL_DAYS}-day trial`}
              </span>
            )}
            <p className="font-semibold text-ink">Waldo</p>
            <p className="mt-1 text-sm text-gray-500">Know where you've been. Tell who you want.</p>
            <p className="mt-6 font-display text-6xl leading-none">
              {interval === 'year' ? money(PRICES.year) : money(PRICES.month)}
              <span className="font-sans text-base text-gray-500"> / {interval === 'year' ? 'year' : 'month'}</span>
            </p>
            <p className="mt-2 text-sm text-gray-500">
              {interval === 'year' ? `That's ${money(PRICES.year / 12)} a month, billed yearly` : 'Billed monthly'}
              {!BILLING_ENABLED ? ', once the beta ends' : ''}
            </p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{f}</li>)}
            </ul>
            <div className="mt-8">{cta()}</div>
            <p className="mt-3 text-xs text-gray-500 text-center">
              {subscribed && user?.plan_current_period_end
                ? `${isTrialing(user) ? 'Your trial ends' : user.plan_cancel_at_period_end ? 'Ends' : 'Renews'} ${new Date(user.plan_current_period_end).toLocaleDateString()}.`
                : finePrint}
            </p>
          </div>
        </section>

        {/* Promise */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-stone-950 text-stone-100 p-7 md:p-10 flex flex-col md:flex-row gap-5 md:items-center">
            <ShieldCheck className="w-8 h-8 text-[#ff6b78] shrink-0" />
            <div>
              <p className="font-display text-3xl leading-tight">You're the customer, not the product.</p>
              <p className="mt-2 text-stone-400 leading-relaxed">
                Your subscription pays for Waldo, so there are no ads and nothing to sell. Every arrival email goes
                to everyone you chose, and if one doesn't arrive, we tell you. Your friends never pay anything.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 md:py-24">
          <h2 className="font-display text-4xl md:text-5xl text-center">Questions</h2>
          <Accordion type="single" collapsible className="mt-10">
            {[
              ...(!BILLING_ENABLED ? [['Is Waldo free right now?', `Yes, while it's in beta, with everything on this page included. We'll email you before billing starts${TRIAL_DAYS > 0 ? `, and you'll get a ${TRIAL_DAYS}-day trial then` : ''}. Nothing is charged unless you subscribe.`]] : []),
              ['Is there a free plan?', `No. A free plan would have to be paid for by ads or by selling data, and Waldo handles where you've been. One plan at ${money(PRICES.year)} a year keeps it simple and keeps your data yours.`],
              ...(TRIAL_DAYS > 0 ? [['How does the trial work?', `You get ${TRIAL_DAYS} days with everything included. We ask for a card up front and charge it when the trial ends, unless you cancel first from your profile. One trial per account.`]] : []),
              ['Do my friends have to pay?', 'Never. Friends get your emails for free, with or without a Waldo account.'],
              ['What happens if I cancel?', 'You keep everything until the end of the period you paid for. After that your journal and day counts stay put and you can export them any time, but calendars stop syncing and no more updates go out until you subscribe again.'],
              ['Which calendars work?', 'Google Calendar today, with others coming soon. Once it is connected you can still add, edit or delete trips by hand.'],
              ['How accurate is "seen"?', "It's a good guide, not a guarantee. Some mail apps open emails automatically and others block the signal. Delivered and bounced are reliable: they come from your friends' mail servers."],
            ].map(([q, a]) => (
              <AccordionItem key={q} value={q} className="border-gray-200">
                <AccordionTrigger className="text-left text-base md:text-lg font-medium py-5 hover:no-underline">{q}</AccordionTrigger>
                <AccordionContent className="text-base text-gray-600 leading-relaxed pb-6">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function ctaClass(variant) {
  return cn(
    'w-full inline-flex items-center justify-center gap-2 h-12 rounded-full font-medium transition-colors',
    variant === 'brand' && 'bg-brand hover:bg-brand-dark text-white',
    variant === 'outline' && 'border border-gray-300 text-gray-800 hover:bg-gray-50',
    variant === 'muted' && 'bg-gray-100 text-gray-500 cursor-default',
  );
}
