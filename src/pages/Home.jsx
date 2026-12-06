import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Briefcase, CalendarDays, Check, CheckCheck, Code2, Download, Eye, Globe2, Home as HomeIcon,
  Link2, MapPin, Menu, Plane, Receipt, Sparkles, Twitter, X,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import NewsletterSignup from '@/components/proximity/NewsletterSignup';
import { cn } from '@/lib/utils';
import { BILLING_ENABLED, MAX_CONNECTIONS, PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';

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
  { href: '/proximity', label: 'City guides' },
];

export default function Home() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [holdForAuth] = useState(hasStoredSession);

  useEffect(() => {
    document.title = 'Waldo – effortless day tracking for every country';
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
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-28 grid md:grid-cols-[1.05fr_1fr] gap-14 md:gap-10 items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-60 animate-ping-slow" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                </span>
                Works with Google Calendar
              </span>
              <h1 className="font-display text-[3.25rem] leading-[1.02] sm:text-6xl md:text-[4.25rem] mt-6 text-ink [text-wrap:balance]">
                Every day, every country. <em className="text-brand whitespace-nowrap">Counted for you.</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Connect your Google Calendar and Waldo builds your travel history on its own, from your
                flights, hotel stays and trips. Then it counts your days in each country and US state, for
                visas and tax residency. No spreadsheet, no digging through old emails.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Start tracking free
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center h-12 px-7 rounded-full border border-gray-300 text-gray-800 font-medium hover:bg-surface transition-colors"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-5 text-sm text-gray-500">{BILLING_ENABLED ? (TRIAL_DAYS > 0 ? `${TRIAL_DAYS}-day trial, then $${PRICES.year} a year.` : `$${PRICES.year} a year.`) : 'Free while in beta.'} Connecting your calendar takes about a minute.</p>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* Principles strip */}
        <section className="border-y border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm text-gray-700">
            {[
              [CalendarDays, 'Fills itself from your calendar'],
              [Globe2, 'Every country and US state'],
              [BarChart3, 'Rolling 183 and 365 days'],
              [Download, 'Export to CSV any time'],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-brand shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <SectionHeading eyebrow="How it works" title={<>Connect once. <em>Waldo keeps count.</em></>}>
            Your trips are already in your calendar. Waldo reads them, keeps your travel history up to date
            and does the counting, so you never rebuild a year from memory again.
          </SectionHeading>
          <ol className="mt-16 grid md:grid-cols-3 gap-10 md:gap-8">
            {[
              {
                n: '01',
                title: 'Connect Google Calendar',
                body: 'Waldo looks through a year back and a year ahead for flights, hotel stays and multi-day trips somewhere else, including a TripIt calendar if you use one.',
              },
              {
                n: '02',
                title: 'Your history fills itself in',
                body: 'Every trip lands in your journal with its city and dates. New trips appear as you book them. Fix anything by hand, add what was never in your calendar, or import a CSV.',
              },
              {
                n: '03',
                title: 'See your days',
                body: 'Days in each country and US state, for the last 183 days, the last 365, and every calendar year. Days with no trip show up too, so you can fill the gaps.',
              },
            ].map((step) => (
              <li key={step.n} className="relative pt-8 border-t border-gray-300">
                <span className="font-display text-5xl text-brand leading-none">{step.n}</span>
                <h3 className="mt-5 text-xl font-semibold text-ink">{step.title}</h3>
                <p className="mt-3 text-gray-600 leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Who it's for */}
        <section id="who" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 pb-24 md:pb-32">
          <div className="grid md:grid-cols-2 gap-14 items-center">
            <SectionHeading eyebrow="Who it's for" title={<>For anyone who lives in <em>more than one place.</em></>}>
              If someone may one day ask how many days you spent somewhere, Waldo has the answer ready.
            </SectionHeading>
            <div className="rounded-3xl border border-gray-200 bg-surface p-6 md:p-7 [&>*:first-child]:mt-0">
              <CalendarMock />
            </div>
          </div>
          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              [Briefcase, 'Remote workers and nomads', '"How long have I been in Portugal this year?" One look, not an evening with a spreadsheet.'],
              [HomeIcon, 'Two homes', 'Splitting the year between New York and Florida, or London and Lisbon? See the count per state and per country.'],
              [Plane, 'Visas and day limits', 'Keep an eye on stays that come with a limit, with a running count for the last 183 and 365 days.'],
              [Receipt, 'Tax season', 'Give your accountant a clean day count, or export every trip to CSV, instead of piecing it together from old bookings.'],
            ].map(([Icon, title, body]) => (
              <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-5">
                <Icon className="w-5 h-5 text-brand" />
                <h3 className="mt-3 font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Friends in town */}
        <section id="friends" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32 grid md:grid-cols-2 gap-14 items-center">
            <SectionHeading eyebrow="Also in Waldo" title={<>Your people know <em>where you are.</em></>}>
              Choose who should hear about your trips. On the day you arrive, they get a short email from
              you with the city and the dates, and friends who live there find out you're in town. You can
              see who got it, and nothing goes out unless you want it to.
            </SectionHeading>
            <div className="rounded-3xl border border-gray-200 bg-paper p-6 md:p-7 [&>*:first-child]:mt-0">
              <AlertMock />
              <HomeBaseMock />
            </div>
          </div>
        </section>

        {/* Features bento */}
        <section id="features" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
            <SectionHeading eyebrow="Features" title={<>A travel history <em>that keeps itself.</em></>}>
              Every trip, from your calendar or added by hand, in one place that's yours to keep.
            </SectionHeading>

            <div className="mt-16 grid grid-cols-1 md:grid-cols-6 gap-4 md:gap-5">
              <FeatureCard
                className="md:col-span-4"
                icon={MapPin}
                title="Your travel journal"
                body="Trips from your calendar land here on their own, with nights counted for you. Add one by hand, import a CSV, or export everything any time."
              >
                <JournalMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={CheckCheck}
                title="Know who got it"
                body="Delivered and opened, person by person. Nudge anyone who missed it."
              >
                <SeenMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={Link2}
                title="A public profile"
                body="One link anyone can open to see where you are now and subscribe for updates."
              >
                <div className="mt-6 rounded-xl border border-gray-200 bg-surface px-3 py-2.5 font-mono text-xs text-gray-600 truncate">
                  waldo.community/u/<span className="text-brand">yourname</span>
                </div>
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={Code2}
                title="Embed on your site"
                body="Paste a short snippet into your site to show the city you're in now."
              >
                <div className="mt-6 rounded-xl bg-stone-900 px-3 py-2.5 font-mono text-xs text-stone-300 truncate">
                  <span className="text-[#ff8a95]">&lt;script</span> src=&quot;waldo.community/embed…&quot;<span className="text-[#ff8a95]">&gt;</span>
                </div>
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={Twitter}
                title="Sync your X profile"
                body="Update the location on your X profile with one tap whenever you move."
              >
                <div className="mt-6 flex items-center gap-2 rounded-xl border border-gray-200 bg-surface px-3 py-2.5 text-xs text-gray-700">
                  <MapPin className="w-3.5 h-3.5 text-brand" /> Lisbon, Portugal
                </div>
              </FeatureCard>
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="scroll-mt-20 bg-stone-950 text-stone-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32 grid md:grid-cols-2 gap-14 items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#ff6b78]">Privacy</p>
              <h2 className="font-display text-5xl md:text-6xl leading-[1.05] mt-4">
                Waldo is not <em>a tracker.</em>
              </h2>
              <p className="mt-6 text-lg text-stone-400 leading-relaxed max-w-md">
                Location apps watch your phone all day. Waldo never does. It reads trips from your calendar,
                keeps only the city and the dates, and shares nothing you haven't chosen to share.
              </p>
              <Link to="/privacy" className="inline-flex items-center gap-2 mt-8 text-sm font-medium text-stone-200 hover:text-white underline underline-offset-4 decoration-stone-600">
                Read the privacy policy <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="rounded-3xl border border-stone-800 bg-stone-900/60 overflow-hidden">
              <div className="grid grid-cols-2 text-xs font-semibold uppercase tracking-wider">
                <div className="px-4 sm:px-5 py-4 text-stone-500 border-b border-stone-800">Tracking apps</div>
                <div className="px-4 sm:px-5 py-4 text-[#ff6b78] border-b border-l border-stone-800">Waldo</div>
              </div>
              {[
                ['Live GPS, all the time', 'The city and the dates'],
                ['Runs in the background', 'Nothing runs on your phone'],
                ['Everyone in the circle sees all', 'You pick who hears about it'],
                ['Your history is the product', 'Export or delete it any time'],
              ].map(([them, us]) => (
                <div key={us} className="grid grid-cols-2 text-sm">
                  <div className="px-4 sm:px-5 py-4 text-stone-500 border-b border-stone-800 flex gap-2">
                    <X className="w-4 h-4 shrink-0 mt-0.5 text-stone-600" />{them}
                  </div>
                  <div className="px-4 sm:px-5 py-4 text-stone-100 border-b border-l border-stone-800 flex gap-2">
                    <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#ff6b78]" />{us}
                  </div>
                </div>
              ))}
              <div className="px-4 sm:px-5 py-4 text-xs text-stone-500 flex items-center gap-2">
                <Eye className="w-3.5 h-3.5 shrink-0" /> Turn off automatic sharing and every trip waits for your OK.
              </div>
            </div>
          </div>
        </section>

        {/* Proximity newsletter */}
        <section id="proximity" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <div className="grid md:grid-cols-[1fr_1.15fr] gap-12 md:gap-16 items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">New from Waldo · Free</p>
              <h2 className="font-display text-5xl md:text-6xl leading-[1.05] mt-4 text-ink">
                <em className="text-brand">Proximity:</em> what's good in your city this week.
              </h2>
              <p className="mt-5 text-lg text-gray-600 leading-relaxed">
                A short weekly guide to the coolest things to do where you are, researched every week from
                local blogs, papers, listings and the accounts locals follow, with every pick checked against
                its source. On the web, or in your inbox every Thursday.
              </p>
              <Link to="/proximity" className="group mt-7 inline-flex items-center gap-2 font-medium text-ink hover:text-brand transition-colors">
                Browse this week's city guides
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
            <div className="rounded-3xl border border-gray-200 bg-surface p-6 sm:p-8 shadow-[0_20px_60px_-40px_rgba(28,25,23,0.35)]">
              <p className="font-display text-3xl text-ink">Get it every Thursday</p>
              <p className="mt-2 text-sm text-gray-600">Pick your city. Free, one click to unsubscribe.</p>
              <div className="mt-6"><NewsletterSignup stacked /></div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <SectionHeading eyebrow="FAQ" title={<>Questions, <em>answered.</em></>} />
          <Accordion type="single" collapsible className="mt-12">
            {[
              ['How does Waldo find my trips?', 'Connect your Google Calendar and Waldo looks for flights (including the ones Gmail adds), hotel stays, "Trip to…" events and multi-day events in another city, a year back and a year ahead. Each trip goes into your journal with its city and dates. You can also add trips by hand or import a CSV.'],
              ['How are days counted?', 'Each calendar day counts once, for the place your journal says you were. On a travel day, the trip that starts that day gets it. Days with no trip logged are shown separately, so gaps are easy to spot and fill. You can see the last 183 days, the last 365 days and each calendar year, by country and by US state.'],
              ['Is this tax or legal advice?', 'No. Waldo keeps an accurate record of where you were and counts the days. Residency and visa rules differ from place to place (some count partial days differently), so for decisions that matter, check the numbers with an accountant or lawyer. Waldo gives them a clean record to start from.'],
              ['What if my calendar is wrong or missing a trip?', 'Edit any trip in your journal, add the ones that were never in your calendar, or delete one that did not happen. Trips you change or delete stay that way: Waldo will not overwrite them.'],
              ['Do I have to connect my calendar?', 'No. You can add trips by hand or import a CSV. The calendar just means you never have to.'],
              ['Does anyone else see my trips?', 'Only if you want them to. You can choose people who get a short email when you arrive somewhere new, or turn automatic sharing off and approve each trip. Your public profile is optional.'],
              ['How precise is the location?', 'City-level. Waldo never tracks your phone. It takes the city from your calendar, or from what you type in.'],
              ['What does it cost?', !BILLING_ENABLED
                ? `Waldo is free while it's in beta, with everything included. After the beta it's one plan: $${PRICES.year} a year or $${PRICES.month} a month, for calendar sync, days per country and US state, sharing with up to ${MAX_CONNECTIONS} people and the delivery report. There's no free plan, so no ads and no selling your data.`
                : `One plan: $${PRICES.year} a year or $${PRICES.month} a month${TRIAL_DAYS > 0 ? `, after a ${TRIAL_DAYS}-day trial` : ''}. It includes everything: calendar sync, days per country and US state, sharing with up to ${MAX_CONNECTIONS} people and the delivery report. There's no free plan, so no ads and no selling your data.`],
              ['Can I get my data out?', 'Yes. Export your whole travel history as CSV from your journal, or delete your account and everything with it.'],
            ].map(([q, a]) => (
              <AccordionItem key={q} value={q} className="border-gray-200">
                <AccordionTrigger className="text-left text-base md:text-lg font-medium py-5 hover:no-underline">{q}</AccordionTrigger>
                <AccordionContent className="text-base text-gray-600 leading-relaxed pb-6">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* CTA */}
        <section className="px-4 sm:px-6 pb-24">
          <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2rem] bg-[#E0243A] px-6 py-16 md:py-24 text-center text-white">
            <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" aria-hidden="true" />
            <div className="relative">
              <Sparkles className="w-6 h-6 mx-auto opacity-80" />
              <h2 className="font-display text-5xl md:text-7xl leading-[1.02] mt-5">
                Stop counting days by hand.
              </h2>
              <p className="mt-5 text-lg text-white/85 max-w-md mx-auto">
                Connect your calendar in a minute. Waldo keeps the count from here.
              </p>
              <Link
                to={SIGN_UP}
                className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
              >
                Start tracking free <ArrowRight className="w-4 h-4" />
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

function FeatureCard({ className, icon: Icon, title, body, children }) {
  return (
    <div className={cn('rounded-3xl border border-gray-200 bg-paper p-6 md:p-7 flex flex-col overflow-hidden', className)}>
      <div className="flex items-center gap-2.5">
        <span className="inline-flex w-8 h-8 items-center justify-center rounded-full bg-surface border border-gray-200">
          <Icon className="w-4 h-4 text-brand" />
        </span>
        <h3 className="font-semibold text-ink">{title}</h3>
      </div>
      <p className="mt-3 text-sm text-gray-600 leading-relaxed">{body}</p>
      <div className="mt-auto">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Illustrations, built from markup so they follow the light/dark theme.
// ---------------------------------------------------------------------------

function HeroVisual() {
  // Sample numbers: 365 days, 312 of them in a logged trip.
  const rows = [
    ['🇺🇸', 'United States', 168],
    ['🇵🇹', 'Portugal', 74],
    ['🇲🇽', 'Mexico', 41],
    ['🇪🇸', 'Spain', 29],
  ];
  return (
    <div className="relative animate-fade-up [animation-delay:150ms] mb-36 md:mb-28" aria-hidden="true">
      <div className="relative rounded-[2rem] border border-gray-200 bg-surface shadow-[0_30px_80px_-30px_rgba(28,25,23,0.35)] overflow-hidden">
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-gray-100">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand">Your days</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl leading-tight text-ink">Days by country</p>
          <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
            {['Last 183 days', 'Last 365 days', '2026', '2025'].map((t) => (
              <span
                key={t}
                className={cn('rounded-full px-3 py-1 border', t === 'Last 365 days' ? 'bg-ink text-paper border-ink' : 'border-gray-200 text-gray-600')}
              >
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="px-5 sm:px-6 py-5 space-y-3.5">
          {rows.map(([flag, country, days]) => (
            <div key={country}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-ink">{flag} {country}</span>
                <span className="font-display text-xl text-ink leading-none">{days}<span className="text-xs font-sans text-gray-500 ml-1">days</span></span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(days / 365) * 100}%` }} />
              </div>
            </div>
          ))}
          <div className="flex items-baseline justify-between text-sm pt-1">
            <span className="text-gray-500">No trip logged</span>
            <span className="text-gray-500">53 days</span>
          </div>
        </div>
      </div>

      <div className="hidden sm:block absolute -top-6 -right-5 rounded-2xl bg-surface/95 backdrop-blur border border-gray-200 shadow-lg px-4 py-3 animate-float max-w-[15rem]">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500"><CalendarDays className="w-3 h-3" />Found in your calendar</p>
        <p className="mt-1 text-sm text-ink leading-snug">Flight to Lisbon (TP 238)</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-green-700"><Check className="w-3 h-3" />Added: Lisbon, Dec 10–15</p>
      </div>

      <div className="absolute top-[calc(100%-0.5rem)] left-3 sm:-left-6 w-[70%] sm:w-60 rounded-2xl bg-surface border border-gray-200 shadow-xl p-4 animate-float [animation-delay:-3s]">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">US states · 2026</p>
        <div className="mt-2 space-y-1.5 text-sm">
          {[['New York', 96], ['Florida', 61], ['California', 11]].map(([state, days]) => (
            <div key={state} className="flex items-center justify-between">
              <span className="text-gray-700">{state}</span>
              <span className="font-semibold text-ink">{days}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SeenMock() {
  const rows = [['Noa', 'Seen'], ['Jonah', 'Seen'], ['Ana', 'Delivered']];
  return (
    <div className="mt-6 rounded-xl bg-surface border border-gray-200 divide-y divide-gray-100" aria-hidden="true">
      {rows.map(([name, state]) => (
        <div key={name} className="flex items-center justify-between px-3 py-2 text-xs">
          <span className="text-gray-700">{name}</span>
          <span className={cn('rounded-full border px-2 py-0.5 font-medium', state === 'Seen' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-600 border-gray-200')}>{state}</span>
        </div>
      ))}
    </div>
  );
}

function JournalMock() {
  const rows = [
    { flag: '🇫🇷', city: 'Paris', country: 'France', dates: 'May 20 – now', days: 9, active: true },
    { flag: '🇮🇹', city: 'Rome', country: 'Italy', dates: 'May 1 – 20', days: 19 },
    { flag: '🇪🇸', city: 'Barcelona', country: 'Spain', dates: 'Mar 15 – Apr 30', days: 46 },
  ];
  return (
    <div className="mt-6 rounded-2xl border border-gray-200 bg-surface overflow-hidden" aria-hidden="true">
      {rows.map((r) => (
        <div key={r.city} className={cn('flex items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-0', r.active && 'bg-brand/[0.06]')}>
          <span className="text-lg">{r.flag}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{r.city} <span className="font-normal text-gray-500">· {r.country}</span></p>
            <p className="text-xs text-gray-500">{r.dates}</p>
          </div>
          <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', r.active ? 'bg-brand text-white' : 'bg-gray-100 text-gray-600')}>
            {r.days}d
          </span>
        </div>
      ))}
    </div>
  );
}

function AlertMock() {
  return (
    <div className="mt-6 space-y-2" aria-hidden="true">
      <div className="flex items-center gap-3 rounded-xl bg-surface border border-gray-200 px-3 py-2.5">
        <span className="w-7 h-7 shrink-0 rounded-full bg-stone-800 text-white text-xs font-semibold flex items-center justify-center">S</span>
        <p className="text-xs text-gray-700 leading-snug">You and <b>Sam</b> are both in <b>Lisbon</b></p>
      </div>
      <div className="flex items-center gap-3 rounded-xl bg-surface border border-gray-200 px-3 py-2.5">
        <span className="w-7 h-7 shrink-0 rounded-full bg-brand text-white text-xs font-semibold flex items-center justify-center">N</span>
        <p className="text-xs text-gray-700 leading-snug">You're off to <b>Berlin</b>, where <b>Noa</b> lives</p>
      </div>
    </div>
  );
}

function HomeBaseMock() {
  const colors = ['bg-stone-700', 'bg-brand', 'bg-stone-500', 'bg-stone-800', 'bg-stone-600'];
  return (
    <div className="mt-6 rounded-xl bg-surface border border-gray-200 p-3" aria-hidden="true">
      <div className="flex -space-x-2">
        {['A', 'J', 'M', 'R', 'T'].map((l, i) => (
          <span key={l} className={cn('w-8 h-8 rounded-full border-2 border-surface flex items-center justify-center text-xs font-semibold text-white', colors[i])}>{l}</span>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-600">5 friends shared their home base</p>
    </div>
  );
}

function CalendarMock() {
  // May 2025 starts on a Thursday. 1–19 Rome, 20–31 Paris.
  const cells = [...Array(4).fill(null), ...Array.from({ length: 31 }, (_, i) => i + 1)];
  return (
    <div className="mt-6 grid sm:grid-cols-[1fr_auto] gap-4 items-end" aria-hidden="true">
      <div className="rounded-2xl border border-gray-200 bg-surface p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-ink">May</span>
          <span className="flex gap-3 text-[10px] text-gray-500">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-gray-300" />Rome</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-brand" />Paris</span>
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => (
            <div
              key={i}
              className={cn(
                'aspect-square max-h-7 w-full rounded-md text-[10px] flex items-center justify-center',
                !d ? '' : d >= 20 ? 'bg-brand text-white' : 'bg-gray-100 text-gray-600'
              )}
            >
              {d}
            </div>
          ))}
        </div>
      </div>
      <div className="flex sm:flex-col gap-2">
        {[['🇪🇸', 'Spain', 46], ['🇮🇹', 'Italy', 19], ['🇫🇷', 'France', 9]].map(([flag, c, d]) => (
          <div key={c} className="flex-1 rounded-xl bg-surface border border-gray-200 px-3 py-2">
            <p className="text-[11px] text-gray-500 whitespace-nowrap">{flag} {c}</p>
            <p className="font-display text-2xl leading-none text-ink">{d}<span className="text-xs font-sans text-gray-500 ml-1">days</span></p>
          </div>
        ))}
      </div>
    </div>
  );
}
