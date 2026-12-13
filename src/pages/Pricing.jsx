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
  BILLING_ENABLED, FREE_CONNECTION_LIMIT, FREE_FEATURES, MAX_CONNECTIONS, PAID_FEATURES, PLAN_FEATURES, PRICES, PRO_ENABLED, PRO_FEATURES,
  PRO_VOLUMES, TRIAL_DAYS, isPro, isSubscribed, isTrialing, openBillingPortal, planName, pricesFor, proVolume, startCheckout,
} from '@/lib/billing';
import { cn } from '@/lib/utils';

const SIGN_UP = '/login?mode=signup';
const SIGN_UP_THEN_PRICING = `/login?mode=signup&next=${encodeURIComponent('/pricing')}`;

const money = (n) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

export default function Pricing() {
  const { isAuthenticated } = useAuth();
  const [interval, setBillingInterval] = useState('year');
  const [busy, setBusy] = useState(null);
  const [volumeIndex, setVolumeIndex] = useState(0);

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
  const onPlus = isSubscribed(user);
  const onPro = isPro(user);
  const volume = PRO_VOLUMES[volumeIndex];
  const currentVolume = proVolume(user);
  // Start the slider on the member's own volume.
  useEffect(() => {
    if (currentVolume) setVolumeIndex(Math.max(0, PRO_VOLUMES.indexOf(currentVolume)));
  }, [currentVolume?.emails]);
  // One trial per account: not for anyone who has subscribed before.
  const trialOffered = TRIAL_DAYS > 0 && !user?.stripe_subscription_id;
  const startLabel = (tier) => (trialOffered ? `Start your ${TRIAL_DAYS}-day trial` : `Upgrade to ${tier === 'pro' ? 'Pro' : 'Plus'}`);

  const upgrade = async (tier) => {
    setBusy(tier);
    try {
      await startCheckout(interval, tier, tier === 'pro' ? volume.emails : undefined);
    } catch {
      setBusy(null);
    }
  };

  // CTA for a paid tier ('plus' or 'pro').
  const paidCta = (tier) => {
    const brand = tier === 'pro' ? 'dark' : 'brand';
    if (!BILLING_ENABLED) {
      return isAuthenticated
        ? <span className={ctaClass('muted')}>Included free during the beta</span>
        : <Link to={SIGN_UP} className={ctaClass(brand)}>Join the beta <ArrowRight className="w-4 h-4" /></Link>;
    }
    if (!isAuthenticated) {
      return <Link to={SIGN_UP_THEN_PRICING} className={ctaClass(brand)}>{startLabel(tier)} <ArrowRight className="w-4 h-4" /></Link>;
    }
    const current = tier === 'pro' ? onPro && currentVolume?.emails === volume.emails : onPlus && !onPro;
    if (current || (tier === 'plus' && onPro)) {
      return <button onClick={() => openBillingPortal()} className={ctaClass('outline')}>Manage billing</button>;
    }
    const label = tier === 'pro' && onPro
      ? `Switch to ${volume.emails.toLocaleString('en-US')} a month`
      : tier === 'pro' && onPlus ? 'Upgrade to Pro' : startLabel(tier);
    return (
      <button onClick={() => upgrade(tier)} disabled={!!busy} className={ctaClass(brand)}>
        {busy === tier ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{label} <ArrowRight className="w-4 h-4" /></>}
      </button>
    );
  };

  const freeCta = () => {
    if (!isAuthenticated) return <Link to={SIGN_UP} className={ctaClass('outline')}>Start free</Link>;
    if (!BILLING_ENABLED) return <span className={ctaClass('muted')}>You're in the beta</span>;
    if (!onPlus) return <span className={ctaClass('muted')}>Your current plan</span>;
    return <Link to="/Location" className={ctaClass('outline')}>Back to your journal</Link>;
  };

  const finePrint = (tier) => {
    const prices = tier === 'pro' ? volume : pricesFor(tier);
    const current = tier === 'pro' ? onPro && currentVolume?.emails === volume.emails : onPlus && !onPro;
    if (current && user?.plan_current_period_end) {
      const end = new Date(user.plan_current_period_end).toLocaleDateString();
      return `You're on ${planName(user)}. ${isTrialing(user) ? 'Your trial ends' : user.plan_cancel_at_period_end ? 'Ends' : 'Renews'} ${end}.`;
    }
    if (!BILLING_ENABLED) return 'Everything is included free during the beta.';
    if (tier === 'pro' && onPlus) return `Switches your ${planName(user)} subscription over; you only pay the difference.`;
    if (trialOffered) return `Free for ${TRIAL_DAYS} days, then ${interval === 'year' ? `${money(prices.year)} a year` : `${money(prices.month)} a month`}. Cancel before then and you won't be charged.`;
    return 'Cancel any time.';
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
            Free to share. <em className="text-brand">Plus to count.</em>
          </h1>
          <p className="mt-6 text-lg text-gray-600 leading-relaxed">
            Share your week with up to {FREE_CONNECTION_LIMIT} people, free, and let your calendar tell them
            when you land. Plus is for bigger lists and for counting every day per country and US state for
            visas and tax, for {money(PRICES.year)} a year.{PRO_ENABLED ? ' Pro sends it all from your own domain.' : ''}
          </p>
          {!BILLING_ENABLED && (
            <div className="mt-8 rounded-2xl border border-brand/25 bg-brand/[0.05] px-5 py-4 text-left sm:text-center">
              <p className="font-semibold text-ink">Waldo is free while in beta.</p>
              <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                Everything below{PRO_ENABLED ? ', Plus and Pro included,' : ', Plus included,'} is free for everyone right now. The prices start when Plus launches,
                and we'll email you before then.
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
        <section className={cn('mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-5', PRO_ENABLED ? 'max-w-6xl lg:grid-cols-3' : 'max-w-4xl')}>
          <div className="rounded-3xl border border-gray-200 bg-surface p-7 flex flex-col">
            <p className="font-semibold text-ink">Free</p>
            <p className="mt-1 text-sm text-gray-500">Keep your people in the loop.</p>
            <p className="mt-6 font-display text-6xl leading-none">$0</p>
            <p className="mt-2 text-sm text-gray-500">Free forever</p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {FREE_FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{f}</li>)}
            </ul>
            <div className="mt-8">{freeCta()}</div>
          </div>

          <div className="relative rounded-3xl border-2 border-brand bg-surface p-7 flex flex-col shadow-[0_24px_60px_-36px_rgb(var(--brand)/0.6)]">
            <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
              {!BILLING_ENABLED ? 'Free during the beta' : TRIAL_DAYS > 0 ? `${TRIAL_DAYS} days free` : 'For visas and tax'}
            </span>
            <p className="font-semibold text-ink">Plus</p>
            <p className="mt-1 text-sm text-gray-500">Every day, every country, counted.</p>
            <p className="mt-6 font-display text-6xl leading-none">
              {interval === 'year' ? money(PRICES.year) : money(PRICES.month)}
              <span className="font-sans text-base text-gray-500"> / {interval === 'year' ? 'year' : 'month'}</span>
            </p>
            <p className="mt-2 text-sm text-gray-500">
              {interval === 'year' ? `That's ${money(PRICES.year / 12)} a month, billed yearly` : 'Billed monthly'}
              {!BILLING_ENABLED ? ', after the beta' : ''}
            </p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {PAID_FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{f}</li>)}
            </ul>
            <div className="mt-8">{paidCta('plus')}</div>
            <p className="mt-3 text-xs text-gray-500 text-center">{finePrint('plus')}</p>
          </div>

          {PRO_ENABLED && (
          <div className="rounded-3xl border border-gray-200 bg-stone-950 text-stone-100 p-7 flex flex-col md:col-span-2 lg:col-span-1">
            <p className="font-semibold">Pro</p>
            <p className="mt-1 text-sm text-stone-400">Your name, your domain.</p>
            <p className="mt-6 font-display text-6xl leading-none">
              {interval === 'year' ? money(volume.year) : money(volume.month)}
              <span className="font-sans text-base text-stone-400"> / {interval === 'year' ? 'year' : 'month'}</span>
            </p>
            <p className="mt-2 text-sm text-stone-400">
              {interval === 'year' ? `That's ${money(volume.year / 12)} a month, billed yearly` : 'Billed monthly'}
              {!BILLING_ENABLED ? ', after the beta' : ''}
            </p>
            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="pro-volume" className="text-sm font-medium">
                  {volume.emails.toLocaleString('en-US')} emails a month
                </label>
                <span className="text-xs text-stone-400">up to {volume.people.toLocaleString('en-US')} people</span>
              </div>
              <input
                id="pro-volume"
                type="range"
                min={0}
                max={PRO_VOLUMES.length - 1}
                step={1}
                value={volumeIndex}
                onChange={(e) => setVolumeIndex(Number(e.target.value))}
                aria-valuetext={`${volume.emails.toLocaleString('en-US')} emails a month, ${money(interval === 'year' ? volume.year : volume.month)} a ${interval}`}
                className="mt-3 w-full accent-[#ff6b78] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] text-stone-500">
                {PRO_VOLUMES.map((v) => <span key={v.emails}>{v.emails >= 1000 ? `${v.emails / 1000}k` : v.emails}</span>)}
              </div>
              <p className="mt-2 text-xs text-stone-500">
                A weekly update to {(Math.round(volume.emails / 4.3 / 50) * 50).toLocaleString('en-US')} people is about {volume.emails.toLocaleString('en-US')} emails a month.
              </p>
            </div>
            <div className="mt-6 rounded-2xl border border-stone-800 bg-stone-900 p-4 text-sm">
              <p className="text-stone-400 text-xs">From</p>
              <p className="font-medium">Maya &lt;hello@updates.mayacohen.com&gt;</p>
              <p className="mt-2 text-stone-400 text-xs">Links open on</p>
              <p className="font-medium">updates.mayacohen.com</p>
              <p className="mt-3 text-xs text-stone-500">Powered by <span className="text-[#ff6b78]">Waldo</span></p>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-stone-300 flex-1">
              {PRO_FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-[#ff6b78] shrink-0 mt-0.5" />{f}</li>)}
            </ul>
            <div className="mt-8">{paidCta('pro')}</div>
            <p className="mt-3 text-xs text-stone-500 text-center">{finePrint('pro')}</p>
          </div>
          )}
        </section>

        {/* Promise */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-stone-950 text-stone-100 p-7 md:p-10 flex flex-col md:flex-row gap-5 md:items-center">
            <ShieldCheck className="w-8 h-8 text-[#ff6b78] shrink-0" />
            <div>
              <p className="font-display text-3xl leading-tight">No ads. We never sell your data.</p>
              <p className="mt-2 text-stone-400 leading-relaxed">
                Plus pays for Waldo, so where you've been stays yours. Every arrival email goes to the people you chose,
                on every plan, and if one doesn't arrive, we tell you. Your friends never pay anything.
              </p>
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-20">
          <h2 className="font-display text-4xl md:text-5xl text-center">Compare plans</h2>
          <div className="mt-10 rounded-3xl border border-gray-200 bg-surface overflow-hidden">
            <div className={cn('grid text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-200', tableCols)}>
              <div className="px-4 sm:px-6 py-4">Feature</div>
              <div className="py-4 text-center">Free</div>
              <div className="py-4 text-center text-brand">Plus</div>
              {PRO_ENABLED && <div className="py-4 text-center text-ink">Pro</div>}
            </div>
            {PLAN_FEATURES.map(([label, free, plus, pro]) => (
              <div key={label} className={cn('grid items-center text-sm border-b border-gray-100 last:border-0', tableCols)}>
                <div className="px-4 sm:px-6 py-3.5 text-gray-700">{label}</div>
                <Cell value={free} />
                <Cell value={plus} />
                {PRO_ENABLED && <Cell value={pro} />}
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-24">
          <h2 className="font-display text-4xl md:text-5xl text-center">Questions</h2>
          <Accordion type="single" collapsible className="mt-10">
            {[
              ...(!BILLING_ENABLED ? [['Is Waldo free right now?', `Yes. Everything on this page, Plus included, is free while Waldo is in beta. After the beta, Free stays free for up to ${FREE_CONNECTION_LIMIT} people, and we'll email you before anything changes.`]] : []),
              ['What do I get for free?', `Photo updates from your name to up to ${FREE_CONNECTION_LIMIT} people, as often as you like, plus calendar sync that finds your trips and an arrival email to the same people whenever you land somewhere new. No time limit.`],
              ['What does Plus add?', `Days counted per country and US state for any period (the last 183 or 365 days, or a calendar year), for visas and tax residency. Plus sharing with up to ${MAX_CONNECTIONS} people, the delivery report, nudges and the embed.`],
              ...(PRO_ENABLED ? [['What does Pro add?', `Everything in Plus, sent from your own domain. Your updates, invites and "Where are you?" requests come from an address like hello@updates.yourname.com, in your name alone, and their links open on updates.yourname.com, which shows your Waldo page. Every email still says "Powered by Waldo" at the bottom.`]] : []),
              ...(PRO_ENABLED ? [['How many emails do I need on Pro?', `Count the people you send to and how often. A weekly update to 500 people is about 2,150 emails a month, so the ${PRO_VOLUMES[0].emails.toLocaleString('en-US')} step covers it. Updates, nudges and resends all count; invites don't. You can see this month's count in your profile and move the slider up or down any time, and Stripe only charges the difference. If you run out, the rest wait until you move up or the month resets, and you can send them with "Send to more people".`]] : []),
              ...(PRO_ENABLED ? [['How do I set up my domain?', 'You need a domain you own, like yourname.com. In your profile, enter a subdomain such as updates.yourname.com and we give you a few DNS records to copy into wherever you bought the domain. We check them for you and email you when it\'s live, usually within the hour. Your normal email and website on yourname.com keep working.']] : []),
              ...(TRIAL_DAYS > 0 ? [['How does the trial work?', `Plus is free for ${TRIAL_DAYS} days. We ask for a card up front and charge it when the trial ends, unless you cancel first from your profile. One trial per account.`]] : []),
              ['Do my friends have to pay?', 'Never. Friends get your emails for free, with or without a Waldo account.'],
              [`What if I have more than ${FREE_CONNECTION_LIMIT} people on Free?`, `Your updates go to the first ${FREE_CONNECTION_LIMIT} people you added, and you can't add more until you upgrade or remove someone.`],
              ['What happens if I cancel Plus?', `You keep Plus until the end of the period you paid for, then move to Free. Your trips and day counts stay, and you can export them any time.`],
              ['Which calendars work?', 'Google Calendar today, with others coming soon. You can still add, edit or delete trips by hand.'],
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

const tableCols = PRO_ENABLED
  ? 'grid-cols-[1fr_4rem_4rem_4rem] sm:grid-cols-[1fr_7rem_7rem_7rem]'
  : 'grid-cols-[1fr_4.5rem_4.5rem] sm:grid-cols-[1fr_8rem_8rem]';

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
    variant === 'dark' && 'bg-paper text-ink hover:bg-white',
    variant === 'outline' && 'border border-gray-300 text-gray-800 hover:bg-gray-50',
    variant === 'muted' && 'bg-gray-100 text-gray-500 cursor-default',
  );
}
