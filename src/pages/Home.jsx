import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, Globe2, Lock, Menu, Plane, Share2, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { cn } from '@/lib/utils';
import { BILLING_ENABLED, PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';

const SIGN_UP = '/login?mode=signup';
const SIGN_IN = '/login';

// Supabase keeps the session in localStorage. If one is there the visitor is
// probably signed in, so hold the landing page back until auth resolves
// instead of flashing it before the redirect into the app.
const hasStoredSession = () => {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
  } catch {
    return false;
  }
};

const NAV = [
  { href: '#how', label: 'How it works' },
  { href: '/pricing', label: 'Pricing' },
];

export default function Home() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [holdForAuth] = useState(hasStoredSession);

  useEffect(() => {
    document.title = 'Waldo – every day, every country, counted. For tax residency and visas.';
    return () => { document.title = 'Waldo'; };
  }, []);

  useEffect(() => {
    if (!isLoadingAuth && isAuthenticated) navigate('/Location', { replace: true });
  }, [isLoadingAuth, isAuthenticated, navigate]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (holdForAuth && (isLoadingAuth || isAuthenticated)) {
    return <div className="min-h-screen bg-paper" />;
  }

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Header */}
      <header
        className={cn(
          'sticky top-0 z-50 transition-colors duration-300',
          scrolled || menuOpen ? 'bg-paper/85 backdrop-blur-md border-b border-gray-200/70' : 'border-b border-transparent'
        )}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Waldo home">
            <Logo className="h-8" loading="eager" fetchPriority="high" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm text-gray-600" aria-label="Main">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-ink transition-colors">{n.label}</a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <Link to={SIGN_IN} className="text-sm font-medium text-gray-700 hover:text-ink px-3 py-2 rounded-full transition-colors">
              Sign in
            </Link>
            <Link
              to={SIGN_UP}
              className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors"
            >
              Get started
            </Link>
          </div>

          <button
            className="md:hidden p-2 -mr-2 rounded-full text-gray-700 hover:bg-gray-100 transition-colors"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-gray-200/70 px-4 pb-6 pt-2">
            <nav className="flex flex-col" aria-label="Main">
              {NAV.map((n) => (
                <a key={n.href} href={n.href} onClick={() => setMenuOpen(false)} className="py-3 text-base text-gray-700 border-b border-gray-100">
                  {n.label}
                </a>
              ))}
            </nav>
            <div className="grid grid-cols-2 gap-3 mt-5">
              <Link to={SIGN_IN} className="text-center text-sm font-medium border border-gray-300 rounded-full py-2.5">Sign in</Link>
              <Link to={SIGN_UP} className="text-center text-sm font-medium bg-ink text-paper rounded-full py-2.5">Get started</Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_70%_40%,black_20%,transparent_70%)] pointer-events-none" aria-hidden="true" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-28 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-14 lg:gap-10 items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-60 animate-ping-slow" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                </span>
                For people who live in more than one place
              </span>
              <h1 className="font-display text-[3.25rem] leading-[1.02] sm:text-6xl lg:text-[4.25rem] mt-6 text-ink">
                Every day, every country.<br />
                <em className="text-gray-500">Counted&nbsp;for&nbsp;you.</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Waldo reads your Google Calendar, finds your flights and stays, and counts your days in each
                country and US state. It counts the trips you&rsquo;ve planned too, so you know how many days
                you have left before a tax or visa line.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Count my days
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center h-12 px-7 rounded-full border border-gray-300 text-gray-800 font-medium hover:bg-surface transition-colors"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-5 text-sm text-gray-500">{BILLING_ENABLED ? `${TRIAL_DAYS > 0 ? `${TRIAL_DAYS} days free, then ` : ''}$${PRICES.year} a year.` : 'Free while in beta.'}</p>
            </div>

            <RulesVisual />
          </div>
        </section>

        {/* Principles strip */}
        <section className="border-y border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm text-gray-700">
            {[
              [CalendarDays, 'From your Google Calendar'],
              [Globe2, 'Every country and US state'],
              [Plane, 'Planned trips counted ahead'],
              [Lock, 'Private. Nobody is emailed.'],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-brand shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* The problem */}
        <section id="why" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="Why Waldo" title={<>&ldquo;How many days were you in Israel?&rdquo; <em>Know before anyone asks.</em></>}>
            Dual citizens, digital nomads, executives who are always on a plane, people with homes in more
            than one place, and anyone near a residency line all end up counting days. Most do it in a spreadsheet, from memory, in April. Waldo keeps the count
            as you go, from the calendar you already keep.
          </SectionHeading>
          <div className="mt-14 grid md:grid-cols-3 gap-4">
            {[
              { who: 'A spreadsheet', what: 'Only what you remember to type', when: 'Rebuilt every tax season', us: false },
              { who: 'Apps that track your phone', what: 'Where you have been', when: 'Nothing about the trips ahead', us: false },
              { who: 'Waldo', what: 'Where you were and where you\'re going', when: 'Days left, worked out from your plans', us: true },
            ].map((c) => (
              <div key={c.who} className={cn('rounded-2xl border p-6', c.us ? 'border-brand/40 bg-brand/[0.05]' : 'border-gray-200 bg-surface')}>
                <p className={cn('text-xs font-semibold uppercase tracking-wider', c.us ? 'text-brand' : 'text-gray-500')}>{c.who}</p>
                <p className="mt-3 text-lg font-semibold text-ink">{c.what}</p>
                <p className="mt-1 text-gray-600">{c.when}</p>
                {c.us && <p className="mt-4 flex items-center gap-1.5 text-sm text-brand"><Check className="w-4 h-4" />&ldquo;If I fly on June 3, am I still under 183?&rdquo;</p>}
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="How it works" title={<>Connect once. <em>Always know where you stand.</em></>} />
            <ol className="mt-14 grid md:grid-cols-3 gap-10 md:gap-8">
              {[
                { n: '01', title: 'Connect your calendar', body: 'Sign in with Google and connect one or more calendars. Waldo reads a year back and a year ahead.' },
                { n: '02', title: 'Waldo finds your trips', body: 'Flights, hotel stays, TripIt plans and meetings with an address become days in a place. Add or fix any trip by hand.' },
                { n: '03', title: 'See your days left', body: 'Pick the rules you follow. Each one shows days so far, days your plans add, and how many you have left.' },
              ].map((step) => (
                <li key={step.n} className="relative pt-8 border-t border-gray-300">
                  <span className="font-display text-5xl text-brand leading-none">{step.n}</span>
                  <h3 className="mt-5 text-xl font-semibold text-ink">{step.title}</h3>
                  <p className="mt-3 text-gray-600 leading-relaxed">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Rules */}
        <section id="rules" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="Rules" title={<>The tests that decide <em>your tax year.</em></>}>
            Waldo picks the ones that fit from the countries in your trips. You can turn any of them on or off.
          </SectionHeading>
          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              ['Israel: 183 days', '183 days in Israel in a tax year and you are presumed resident.'],
              ['Israel: 30 + 425 days', '30 days this year and 425 over three years, the other Israeli presumption.'],
              ['US FEIE: 330 full days', 'Full days outside the US in any 12 months, for the Foreign Earned Income Exclusion.'],
              ['US substantial presence', 'Weighted US days over three years, for people who aren\'t US citizens.'],
              ['Schengen: 90 in 180', 'Days in the Schengen area in any 180, with your last safe day.'],
              ['Every country and US state', 'Days in each, for the last 183 or 365 days or any calendar year.'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                <h3 className="font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Extras */}
        <section className="border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="Also in Waldo" title={<>Yours, <em>and only yours.</em></>} />
            <div className="mt-14 grid md:grid-cols-3 gap-4">
              {[
                [CalendarDays, 'Several calendars', 'Connect a work and a personal Google account. Trips from both count once.'],
                [Share2, 'Share where you are, if you want', 'A public page, your X bio or a widget for your site can show your current city. Nothing is ever emailed to anyone.'],
                [Lock, 'Private by design', 'Waldo keeps the city and dates of each trip, never your meetings. Delete everything any time.'],
              ].map(([Icon, title, body]) => (
                <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                  <Icon className="w-5 h-5 text-brand" />
                  <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="FAQ" title={<>Questions, <em>answered.</em></>} />
          <Accordion type="single" collapsible className="mt-10">
            {[
              ['Is this tax advice?', 'No. Waldo counts days so you can plan and have a record. Residency also depends on things like where your home and family are, so check your situation with an advisor.'],
              ['How does Waldo know where I was?', 'From your Google Calendar: flights (including Gmail and TripIt events), hotel stays, trips and meetings with an address. Days with nothing on them count where you last were, and are marked so you can check them. You can add or fix any trip by hand.'],
              ['Do I have to connect my calendar?', 'No. You can add trips by hand. The calendar just saves you the typing and catches trips you would forget.'],
              ['Does Waldo email my contacts?', 'No. Waldo never emails anyone on your behalf. If you want people to know where you are, you can share a link or show your city in your X bio.'],
              ['What does it cost?', !BILLING_ENABLED
                ? `Free while in beta. After that it's $${PRICES.year} a year.`
                : `$${PRICES.year} a year or $${PRICES.month} a month${TRIAL_DAYS > 0 ? `, free for the first ${TRIAL_DAYS} days` : ''}.`],
            ].map(([q, a]) => (
              <AccordionItem key={q} value={q} className="border-gray-200">
                <AccordionTrigger className="text-left text-base md:text-lg font-medium py-5 hover:no-underline">{q}</AccordionTrigger>
                <AccordionContent className="text-base text-gray-600 leading-relaxed pb-6">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <p className="mt-6 text-sm text-gray-500">
            More on <Link to="/pricing" className="underline underline-offset-4 hover:text-ink">pricing</Link> and{' '}
            <Link to="/privacy" className="underline underline-offset-4 hover:text-ink">privacy</Link>.
          </p>
        </section>

        {/* CTA */}
        <section className="px-4 sm:px-6 pb-24">
          <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2rem] bg-[#E0243A] px-6 py-16 md:py-24 text-center text-white">
            <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" aria-hidden="true" />
            <div className="relative">
              <h2 className="font-display text-5xl md:text-7xl leading-[1.02] mt-5">
                Know your days before your accountant asks.
              </h2>
              <Link
                to={SIGN_UP}
                className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
              >
                Count my days <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionHeading({ eyebrow, title, children }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
      <h2 className="font-display text-5xl md:text-6xl leading-[1.05] mt-4 text-ink [&_em]:text-gray-500">{title}</h2>
      {children && <p className="mt-5 text-lg text-gray-600 leading-relaxed">{children}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Illustration, built from markup so it follows the light/dark theme. The
// numbers are an example, not anyone's data.
// ---------------------------------------------------------------------------

function RuleMock({ title, sub, used, planned = 0, limit, note, good = true }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-surface px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
        </div>
        <p className="font-display text-3xl leading-none text-ink shrink-0">{used + planned}<span className="text-base text-gray-400"> / {limit}</span></p>
      </div>
      <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden flex">
        <span className={cn('h-full', good ? 'bg-brand' : 'bg-red-500')} style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
        {planned > 0 && <span className="h-full bg-brand/40" style={{ width: `${(planned / limit) * 100}%` }} />}
      </div>
      <p className="mt-2 text-xs text-gray-600">{note}</p>
    </div>
  );
}

function RulesVisual() {
  return (
    <div className="relative w-full max-w-xl mx-auto lg:max-w-none animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      <div className="rounded-[1.75rem] border border-gray-200 bg-paper shadow-[0_30px_80px_-30px_rgba(28,25,23,0.35)] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between px-1">
          <p className="text-sm font-semibold text-ink">Your rules</p>
          <p className="text-xs text-gray-500">2026</p>
        </div>
        <RuleMock title="Israel: 183 days" sub="Days in Israel this tax year" used={141} planned={23} limit={183}
          note="18 more days in Israel this year stays under 183" />
        <RuleMock title="FEIE: 330 full days abroad" sub="Full days outside the US in 12 months" used={337} limit={330}
          note="Met: 337 full days abroad from Jan 9 to Jan 8" />
        <RuleMock title="Schengen: 90 in 180" sub="Days in the Schengen area in the last 180" used={34} limit={90}
          note="56 days left · last safe day if you stay: Mar 2" />
      </div>

      <div className="absolute -top-6 right-2 sm:-right-3 w-56 rounded-2xl bg-ink text-paper shadow-xl px-4 py-3 animate-float">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><Plane className="w-3 h-3" />From your calendar</p>
        <p className="mt-1 text-sm leading-snug">TLV → JFK, Jun 3 · counted as a planned trip</p>
      </div>
    </div>
  );
}
