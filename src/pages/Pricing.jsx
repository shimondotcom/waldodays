import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Loader2, Minus, ShieldCheck } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  BILLING_ENABLED, FOUNDING_PRICES, FREE_CONNECTION_LIMIT, PLAN_FEATURES, PLUS_PRICES, isPlus, openBillingPortal, startCheckout,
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

  // During the beta everyone who signs up is a founding member.
  const founding = !BILLING_ENABLED || !!user?.founding_member;
  const afterBeta = BILLING_ENABLED ? '' : ' after the beta';
  const prices = founding ? FOUNDING_PRICES : PLUS_PRICES;
  const yearlySaving = Math.round((1 - PLUS_PRICES.year / (PLUS_PRICES.month * 12)) * 100);
  const onPlus = isPlus(user);

  const upgrade = async () => {
    setBusy(true);
    try {
      await startCheckout(interval);
    } catch {
      setBusy(false);
    }
  };

  const plusCta = () => {
    if (!BILLING_ENABLED) {
      return isAuthenticated
        ? <span className={ctaClass('muted')}>Included free during the beta</span>
        : <Link to={SIGN_UP} className={ctaClass('brand')}>Start free <ArrowRight className="w-4 h-4" /></Link>;
    }
    if (!isAuthenticated) {
      return <Link to={SIGN_UP_THEN_PRICING} className={ctaClass('brand')}>Start with Plus <ArrowRight className="w-4 h-4" /></Link>;
    }
    if (onPlus) {
      return <button onClick={() => openBillingPortal()} className={ctaClass('outline')}>Manage billing</button>;
    }
    return (
      <button onClick={upgrade} disabled={busy} className={ctaClass('brand')}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Upgrade to Plus <ArrowRight className="w-4 h-4" /></>}
      </button>
    );
  };

  const freeCta = () => {
    if (!isAuthenticated) return <Link to={SIGN_UP} className={ctaClass('outline')}>Start free</Link>;
    if (!BILLING_ENABLED) return <span className={ctaClass('muted')}>You're in the beta</span>;
    if (!onPlus) return <span className={ctaClass('muted')}>Your current plan</span>;
    return <Link to="/Location" className={ctaClass('outline')}>Back to your journal</Link>;
  };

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
            Delivery is <em className="text-brand">always free.</em>
          </h1>
          <p className="mt-6 text-lg text-gray-600 leading-relaxed">
            On every plan, every update goes to everyone you add. No algorithm, no boosting, no paying to
            reach your own friends. Plus is for knowing exactly how it landed.
          </p>
          {!BILLING_ENABLED && (
            <div className="mt-8 rounded-2xl border border-brand/25 bg-brand/[0.05] px-5 py-4 text-left sm:text-center">
              <p className="font-semibold text-ink">Waldo is free while in beta.</p>
              <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                Everything below, Plus included, is free for everyone right now, with no limit on people.
                Sign up during the beta and you'll lock in the founding price
                ({money(FOUNDING_PRICES.month)}/month or {money(FOUNDING_PRICES.year)}/year) when Plus launches.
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

        {/* Plans */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-5">
          <div className="rounded-3xl border border-gray-200 bg-surface p-7 flex flex-col">
            <p className="font-semibold text-ink">Free</p>
            <p className="mt-1 text-sm text-gray-500">Keep your people in the loop.</p>
            <p className="mt-6 font-display text-6xl leading-none">$0</p>
            <p className="mt-2 text-sm text-gray-500">Free forever</p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {[
                'Unlimited trip updates',
                `Share with up to ${FREE_CONNECTION_LIMIT} people`,
                'Every update emailed from your name',
                'Replies go straight to you',
                'Alerts when an email bounces',
                'Same-city alerts and home bases',
              ].map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{f}</li>)}
            </ul>
            <div className="mt-8">{freeCta()}</div>
          </div>

          <div className="relative rounded-3xl border-2 border-brand bg-surface p-7 flex flex-col shadow-[0_24px_60px_-36px_rgb(var(--brand)/0.6)]">
            <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
              {!BILLING_ENABLED ? 'Free during the beta' : founding ? 'Founding member price' : 'Know it landed'}
            </span>
            <p className="font-semibold text-ink">Plus</p>
            <p className="mt-1 text-sm text-gray-500">Know exactly who got it.</p>
            <p className="mt-6 font-display text-6xl leading-none">
              {interval === 'year' ? money(prices.year / 12) : money(prices.month)}
              <span className="font-sans text-base text-gray-500"> / month</span>
            </p>
            <p className="mt-2 text-sm text-gray-500">
              {interval === 'year' ? `${money(prices.year)} billed yearly${afterBeta}` : `Billed monthly${afterBeta}`}
              {founding && (
                <span className="ml-1 line-through text-gray-400">
                  {interval === 'year' ? money(PLUS_PRICES.year) : money(PLUS_PRICES.month)}
                </span>
              )}
            </p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {[
                'Everything in Free',
                'Share with unlimited people',
                'Delivery report: delivered and seen, per person',
                'Nudge friends who missed an update',
                'Days per country calendar, for visas and tax',
                'Embed your current city on your site',
              ].map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{f}</li>)}
              <li className="flex gap-2.5 text-gray-500"><Check className="w-4 h-4 text-gray-300 shrink-0 mt-0.5" />Text and WhatsApp delivery, coming soon</li>
            </ul>
            <div className="mt-8">{plusCta()}</div>
            {onPlus && user?.plan_current_period_end && (
              <p className="mt-3 text-xs text-gray-500 text-center">
                You're on Plus. {user.plan_cancel_at_period_end ? 'Ends' : 'Renews'} {new Date(user.plan_current_period_end).toLocaleDateString()}.
              </p>
            )}
          </div>
        </section>

        {/* Promise */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-stone-950 text-stone-100 p-7 md:p-10 flex flex-col md:flex-row gap-5 md:items-center">
            <ShieldCheck className="w-8 h-8 text-[#ff6b78] shrink-0" />
            <div>
              <p className="font-display text-3xl leading-tight">We'll never charge you to reach your friends.</p>
              <p className="mt-2 text-stone-400 leading-relaxed">
                Feeds sell your reach back to you. On Waldo, an update goes to everyone you added whatever plan
                you're on, and if one doesn't arrive, we tell you, on Free too. Your friends never pay anything.
              </p>
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-20">
          <h2 className="font-display text-4xl md:text-5xl text-center">Compare plans</h2>
          {!BILLING_ENABLED && (
            <p className="mt-3 text-center text-gray-600">How the plans will work after the beta. Until then, everyone gets everything.</p>
          )}
          <div className="mt-10 rounded-3xl border border-gray-200 bg-surface overflow-hidden">
            <div className="grid grid-cols-[1fr_5rem_5rem] sm:grid-cols-[1fr_8rem_8rem] text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-200">
              <div className="px-4 sm:px-6 py-4">Feature</div>
              <div className="py-4 text-center">Free</div>
              <div className="py-4 text-center text-brand">Plus</div>
            </div>
            {PLAN_FEATURES.map(([label, free, plus]) => (
              <div key={label} className="grid grid-cols-[1fr_5rem_5rem] sm:grid-cols-[1fr_8rem_8rem] items-center text-sm border-b border-gray-100 last:border-0">
                <div className="px-4 sm:px-6 py-3.5 text-gray-700">{label}</div>
                <Cell value={free} />
                <Cell value={plus} />
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-24">
          <h2 className="font-display text-4xl md:text-5xl text-center">Questions</h2>
          <Accordion type="single" collapsible className="mt-10">
            {[
              ...(!BILLING_ENABLED ? [['Is Waldo free right now?', `Yes. Waldo is free while it's in beta, with every feature on this page included and no limit on people. Nothing is charged until Plus launches.`]] : []),
              [BILLING_ENABLED ? 'I joined during the beta. What changes?' : 'What happens after the beta?', `${BILLING_ENABLED ? '' : `Waldo stays free for up to ${FREE_CONNECTION_LIMIT} people, and everyone who signed up during the beta becomes a founding member. `}You're a founding member. You keep the calendar and embed you already had on Free, and Plus is ${money(FOUNDING_PRICES.month)} a month or ${money(FOUNDING_PRICES.year)} a year for as long as you stay subscribed.`],
              ['Do my friends have to pay?', 'Never. Friends get your updates by email for free, with or without a Waldo account.'],
              [`What if I have more than ${FREE_CONNECTION_LIMIT} people on Free?`, `Everyone you already added keeps getting your updates. You just can't add more until you upgrade or remove someone.`],
              ['How accurate is "seen"?', "It's a good guide, not a guarantee. Some mail apps open emails automatically and others block the signal. Delivered and bounced are reliable: they come from your friends' mail servers."],
              ['Can I cancel any time?', 'Yes. Cancel from your profile and you keep Plus until the end of the period you paid for. Then you move to Free, and nobody stops getting your updates.'],
              ['When are text and WhatsApp coming?', "We're working on it. They'll be part of Plus, because each message costs us real money to send, unlike email."],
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

function Cell({ value }) {
  return (
    <div className="py-3.5 flex justify-center text-center text-xs sm:text-sm">
      {value === true ? <Check className="w-4 h-4 text-brand" aria-label="Included" />
        : value === false ? <Minus className="w-4 h-4 text-gray-300" aria-label="Not included" />
        : <span className="text-gray-700">{value}</span>}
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
