import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Loader2, Minus, ShieldCheck } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import LanguageMenu from '@/components/LanguageMenu';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  BILLING_ENABLED, FREE_FEATURES, PAID_FEATURES, PLAN_FEATURES, PRICES, PRO_ENABLED, PRO_FEATURES,
  PRO_VOLUMES, TRIAL_DAYS, isPro, isSubscribed, isTrialing, openBillingPortal, planName, pricesFor, proVolume, startCheckout,
} from '@/lib/billing';
import { cn } from '@/lib/utils';
import { formatDate, formatNumber, t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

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
    document.title = t('Pricing – Waldo');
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
  const startLabel = (tier) => (trialOffered ? t('Start your {days}-day trial', { days: TRIAL_DAYS }) : t('Upgrade to {plan}', { plan: tier === 'pro' ? 'Pro' : 'Plus' }));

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
        ? <span className={ctaClass('muted')}>{t('Included free right now')}</span>
        : <Link to={SIGN_UP} className={ctaClass(brand)}>{t('Get started')}{' '}<ArrowRight className="w-4 h-4" /></Link>;
    }
    if (!isAuthenticated) {
      return <Link to={SIGN_UP_THEN_PRICING} className={ctaClass(brand)}>{startLabel(tier)} <ArrowRight className="w-4 h-4" /></Link>;
    }
    const current = tier === 'pro' ? onPro && currentVolume?.emails === volume.emails : onPlus && !onPro;
    if (current || (tier === 'plus' && onPro)) {
      return <button onClick={() => openBillingPortal()} className={ctaClass('outline')}>{t('Manage billing')}</button>;
    }
    const label = tier === 'pro' && onPro
      ? t('Switch to {emails} a month', { emails: formatNumber(volume.emails) })
      : tier === 'pro' && onPlus ? t('Upgrade to Pro') : startLabel(tier);
    return (
      <button onClick={() => upgrade(tier)} disabled={!!busy} className={ctaClass(brand)}>
        {busy === tier ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{label} <ArrowRight className="w-4 h-4" /></>}
      </button>
    );
  };

  const freeCta = () => {
    if (!isAuthenticated) return <Link to={SIGN_UP} className={ctaClass('outline')}>{t('Start free')}</Link>;
    if (!BILLING_ENABLED) return <span className={ctaClass('muted')}>{t('You\'re in the beta')}</span>;
    if (!onPlus) return <span className={ctaClass('muted')}>{t('Your current plan')}</span>;
    return <Link to="/Dashboard" className={ctaClass('outline')}>{t('Back to Waldo')}</Link>;
  };

  const finePrint = (tier) => {
    const prices = tier === 'pro' ? volume : pricesFor(tier);
    const current = tier === 'pro' ? onPro && currentVolume?.emails === volume.emails : onPlus && !onPro;
    if (current && user?.plan_current_period_end) {
      const end = formatDate(user.plan_current_period_end);
      return `${t('You\'re on {plan}.', { plan: planName(user) })} ${isTrialing(user) ? t('Your trial ends on {date}', { date: end }) : user.plan_cancel_at_period_end ? t('Ends on {date}', { date: end }) : t('Renews on {date}', { date: end })}.`;
    }
    if (!BILLING_ENABLED) return t('Everything is included free during the beta.');
    if (tier === 'pro' && onPlus) return t('Switches your {plan} subscription over; you only pay the difference.', { plan: planName(user) });
    if (trialOffered) return interval === 'year'
      ? t('Free for {days} days, then {price} a year. Cancel before then and you won\'t be charged.', { days: TRIAL_DAYS, price: money(prices.year) })
      : t('Free for {days} days, then {price} a month. Cancel before then and you won\'t be charged.', { days: TRIAL_DAYS, price: money(prices.month) });
    return t('Cancel any time.');
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <header className="border-b border-gray-200/70" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label={t('Waldo home')}><Logo className="h-8" /></Link>
          <div className="flex items-center gap-2">
            <LanguageMenu />
            {isAuthenticated ? (
              <Link to="/Dashboard" className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">
                {t('Open Waldo')}
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-gray-700 hover:text-ink px-3 py-2 rounded-full">{t('Sign in')}</Link>
                <Link to={SIGN_UP} className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">
                  {t('Get started')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Intro */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 pt-16 md:pt-24 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{t('Pricing')}</p>
          <h1 className="font-display text-5xl md:text-7xl leading-[1.02] mt-4">
            {tx('Free to keep. <0>Plus to count.</0>', null, [<em className="text-brand" />])}
          </h1>
          <p className="mt-6 text-lg text-gray-600 leading-relaxed">
            {t('Sharing your city and keeping your trips is free. Plus counts every day per country and US state against the tax and visa rules you follow, warns you before you hit a limit, and gives you a record for your accountant, for {year} a year.', { year: money(PRICES.year) })}
          </p>
          {!BILLING_ENABLED && (
            <div className="mt-8 rounded-2xl border border-brand/25 bg-brand/[0.05] px-5 py-4 text-start sm:text-center">
              <p className="font-semibold text-ink">{t('Waldo is free right now.')}</p>
              <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                {t('Everything below, Plus included, is free for everyone right now. The prices start when Plus launches, and we\'ll email you before then.')}
              </p>
            </div>
          )}

          <div className="mt-10 inline-flex rounded-full border border-gray-200 bg-surface p-1" role="radiogroup" aria-label={t('Billing period')}>
            {[['month', t('Monthly')], ['year', t('Yearly')]].map(([value, label]) => (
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
                {value === 'year' && <span className={cn('ms-1.5 text-xs', interval === value ? 'text-paper/70' : 'text-brand')}>{t('save {n}%', { n: yearlySaving })}</span>}
              </button>
            ))}
          </div>
        </section>

        {/* Plans */}
        <section className={cn('mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-5', PRO_ENABLED ? 'max-w-6xl lg:grid-cols-3' : 'max-w-4xl')}>
          <div className="rounded-3xl border border-gray-200 bg-surface p-7 flex flex-col">
            <p className="font-semibold text-ink">{t('Free')}</p>
            <p className="mt-1 text-sm text-gray-500">{t('Let people know where you are.')}</p>
            <p className="mt-6 font-display text-6xl leading-none">$0</p>
            <p className="mt-2 text-sm text-gray-500">{t('Free forever')}</p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {FREE_FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{t(f)}</li>)}
            </ul>
            <div className="mt-8">{freeCta()}</div>
          </div>

          <div className="relative rounded-3xl border-2 border-brand bg-surface p-7 flex flex-col shadow-[0_24px_60px_-36px_rgb(var(--brand)/0.6)]">
            <span className="absolute -top-3 start-7 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
              {!BILLING_ENABLED ? t('Free during the beta') : TRIAL_DAYS > 0 ? t('{days} days free', { days: TRIAL_DAYS }) : t('For visas and tax')}
            </span>
            <p className="font-semibold text-ink">Plus</p>
            <p className="mt-1 text-sm text-gray-500">{t('Every day, every country, counted.')}</p>
            <p className="mt-6 font-display text-6xl leading-none">
              {interval === 'year' ? money(PRICES.year) : money(PRICES.month)}
              <span className="font-sans text-base text-gray-500"> {interval === 'year' ? t('/ year') : t('/ month')}</span>
            </p>
            <p className="mt-2 text-sm text-gray-500">
              {interval === 'year' ? t('That\'s {money} a month, billed yearly', { money: money(PRICES.year / 12) }) : t('Billed monthly')}
              {!BILLING_ENABLED && <> · {t('after the beta')}</>}
            </p>
            <ul className="mt-7 space-y-3 text-sm text-gray-700 flex-1">
              {PAID_FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{t(f)}</li>)}
            </ul>
            <div className="mt-8">{paidCta('plus')}</div>
            <p className="mt-3 text-xs text-gray-500 text-center">{finePrint('plus')}</p>
          </div>

          {PRO_ENABLED && (
          <div className="rounded-3xl border border-gray-200 bg-stone-950 text-stone-100 p-7 flex flex-col md:col-span-2 lg:col-span-1">
            <p className="font-semibold">Pro</p>
            <p className="mt-1 text-sm text-stone-400">{t('For big lists.')}</p>
            <p className="mt-6 font-display text-6xl leading-none">
              {interval === 'year' ? money(volume.year) : money(volume.month)}
              <span className="font-sans text-base text-stone-400"> {interval === 'year' ? t('/ year') : t('/ month')}</span>
            </p>
            <p className="mt-2 text-sm text-stone-400">
              {interval === 'year' ? t('That\'s {money} a month, billed yearly', { money: money(volume.year / 12) }) : t('Billed monthly')}
              {!BILLING_ENABLED && <> · {t('after the beta')}</>}
            </p>
            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="pro-volume" className="text-sm font-medium">
                  {t('{emails} emails a month', { emails: formatNumber(volume.emails) })}
                </label>
                <span className="text-xs text-stone-400">{t('up to {people} people', { people: formatNumber(volume.people) })}</span>
              </div>
              <input
                id="pro-volume"
                type="range"
                min={0}
                max={PRO_VOLUMES.length - 1}
                step={1}
                value={volumeIndex}
                onChange={(e) => setVolumeIndex(Number(e.target.value))}
                aria-valuetext={`${t('{emails} emails a month', { emails: formatNumber(volume.emails) })}, ${money(interval === 'year' ? volume.year : volume.month)} ${interval === 'year' ? t('/ year') : t('/ month')}`}
                className="mt-3 w-full accent-[#ff6b78] cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] text-stone-500">
                {PRO_VOLUMES.map((v) => <span key={v.emails}>{v.emails >= 1000 ? `${v.emails / 1000}k` : v.emails}</span>)}
              </div>
              <p className="mt-2 text-xs text-stone-500">
                {t('A weekly update to {people} people is about {emails} emails a month.', { people: formatNumber(Math.round(volume.emails / 4.3 / 50) * 50), emails: formatNumber(volume.emails) })}
              </p>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-stone-300 flex-1">
              {PRO_FEATURES.map((f) => <li key={f} className="flex gap-2.5"><Check className="w-4 h-4 text-[#ff6b78] shrink-0 mt-0.5" />{t(f)}</li>)}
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
              <p className="font-display text-3xl leading-tight">{t('No ads. We never sell your data.')}</p>
              <p className="mt-2 text-stone-400 leading-relaxed">
                {t('Plus pays for Waldo, so where you\'ve been stays yours. Waldo only emails the people you pick.')}
              </p>
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-20">
          <h2 className="font-display text-4xl md:text-5xl text-center">{t('Compare plans')}</h2>
          <div className="mt-10 rounded-3xl border border-gray-200 bg-surface overflow-hidden">
            <div className={cn('grid text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-200', tableCols)}>
              <div className="px-4 sm:px-6 py-4">{t('Feature')}</div>
              <div className="py-4 text-center">{t('Free')}</div>
              <div className="py-4 text-center text-brand">Plus</div>
              {PRO_ENABLED && <div className="py-4 text-center text-ink">Pro</div>}
            </div>
            {PLAN_FEATURES.map(([label, free, plus, pro]) => (
              <div key={label} className={cn('grid items-center text-sm border-b border-gray-100 last:border-0', tableCols)}>
                <div className="px-4 sm:px-6 py-3.5 text-gray-700">{t(label)}</div>
                <Cell value={free} />
                <Cell value={plus} />
                {PRO_ENABLED && <Cell value={pro} />}
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-24">
          <h2 className="font-display text-4xl md:text-5xl text-center">{t('Questions')}</h2>
          <Accordion type="single" collapsible className="mt-10">
            {[
              ...(!BILLING_ENABLED ? [[t('Is Waldo free right now?'), t('Yes. Everything on this page, Plus included, is free while Waldo is in beta. We\'ll email you before anything changes.')]] : []),
              [t('What do I get for free?'), t('Your current city in your email signature, on a profile page, in Slack and on GitHub, arrival emails to the people you pick, and Google Calendar sync that finds your trips. No time limit.')],
              [t('What does Plus add?'), t('Days counted per country and US state for any year or rolling window, the tax and visa rules (Israel 183 and 30 + 425, FEIE 330 full days, US substantial presence, Schengen 90/180) with days left, your planned trips counted ahead, an email at 30, 14 and 7 days before you hit a limit, and a day-by-day record (PDF or CSV) to hand your accountant.')],
              [t('Is this tax advice?'), t('No. Waldo counts days so you can plan and keep a record. Residency also depends on things like where your home and family are, so check with an advisor.')],
              ...(TRIAL_DAYS > 0 ? [[t('How does the trial work?'), t('Plus is free for {days} days. We ask for a card up front and charge it when the trial ends, unless you cancel first from your profile. One trial per account.', { days: TRIAL_DAYS })]] : []),
              [t('What happens if I cancel Plus?'), t('You keep Plus until the end of the period you paid for, then move to Free. Your trips stay, and you can export them any time.')],
              [t('Is there a team plan?'), t('No. Every Waldo account is one person, and Free and Plus are both priced for one person. Waldo is also open source, so a company can run its own copy for free.')],
              [t('Who bills me?'), t('Ageless Industries, LLC takes payment for Waldo, through Stripe. That\'s the name you\'ll see on your card statement.')],
              [t('Which calendars work?'), t('Google Calendar today, including several accounts. You can still add, edit or delete trips by hand.')],
            ].map(([q, a]) => (
              <AccordionItem key={q} value={q} className="border-gray-200">
                <AccordionTrigger className="text-start text-base md:text-lg font-medium py-5 hover:no-underline">{q}</AccordionTrigger>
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
      {value === true ? <Check className="w-4 h-4 text-brand" aria-label={t('Included')} />
        : value === false ? <Minus className="w-4 h-4 text-gray-300" aria-label={t('Not included')} />
        : <span className="text-gray-700">{t(value)}</span>}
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
