import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, CalendarDays, Check, FileText, Globe2, Home as HomeIcon, Lock, Menu, Navigation, Plane, Smartphone, X } from 'lucide-react';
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
  { href: '#rules', label: 'Rules' },
  { href: '#faq', label: 'FAQ' },
  { href: '/pricing', label: 'Pricing' },
];

export default function Home() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [holdForAuth] = useState(hasStoredSession);

  useEffect(() => {
    document.title = 'Waldo – count your days in every country, for tax residency and visas.';
    return () => { document.title = 'Waldo'; };
  }, []);

  useEffect(() => {
    if (!isLoadingAuth && isAuthenticated) navigate('/Days', { replace: true });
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
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-28 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-14 lg:gap-10 items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600">
                <Globe2 className="w-3.5 h-3.5 text-brand" />
                For people who live in more than one place
              </span>
              <h1 className="font-display text-[3.1rem] leading-[1.02] sm:text-6xl lg:text-[4.1rem] mt-6 text-ink">
                Know exactly where you spent every day.
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Waldo logs the country and city you&rsquo;re in, from your iPhone and your Google Calendar, and
                counts your days for tax residency and visa rules. Including the trips you haven&rsquo;t taken yet.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Start counting
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <AppStoreSoon />
              </div>
              <p className="mt-5 text-sm text-gray-500">
                {BILLING_ENABLED ? `${TRIAL_DAYS > 0 ? `${TRIAL_DAYS} days free, then ` : ''}$${PRICES.year} a year.` : 'Free while in beta.'} Works on the web today.
              </p>
            </div>

            <DaysPhone />
          </div>
        </section>

        {/* Strip */}
        <section className="border-y border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm text-gray-700">
            {[
              [Navigation, 'Logs your city automatically'],
              [CalendarDays, 'Reads trips from Google Calendar'],
              [Plane, 'Counts planned trips ahead'],
              [Lock, 'Private. Nothing is shared.'],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-brand shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* Two ways to log */}
        <section id="how" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="How it works" title={<>Two ways to log. <em>Use one or both.</em></>}>
            Your phone knows where you are today. Your calendar knows where you&rsquo;re going. Waldo puts them
            together into one count, day by day.
          </SectionHeading>
          <div className="mt-14 grid md:grid-cols-2 gap-4">
            <SourceCard
              icon={Navigation}
              label="iPhone app"
              badge="Coming soon"
              title="Logs your city in the background"
              points={[
                'Turn on automatic logging once',
                'Your city is saved each day, even when Waldo is closed',
                'Only the city and country are kept, never a precise location',
              ]}
            />
            <SourceCard
              icon={CalendarDays}
              label="Google Calendar"
              title="Finds your trips, past and planned"
              points={[
                'Flights, hotel stays and TripIt plans become days in a place',
                'Reads a year back, so your history is there on day one',
                'Trips ahead count too, so you see days left before you book',
              ]}
            />
          </div>
          <p className="mt-6 text-sm text-gray-500">Or add a trip by hand. Anything Waldo guessed is marked so you can check it.</p>
        </section>

        {/* Rules */}
        <section id="rules" className="scroll-mt-20 border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="Rules" title={<>Stay on the right side <em>of every limit.</em></>}>
              Waldo suggests the rules that fit the countries you spend time in. Each shows days so far, days your
              plans add, and how many you have left.
            </SectionHeading>
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ['183-day rule', 'Days in a country in a tax year, the usual line for tax residency. Israel’s 183-day presumption is built in.'],
                ['Israel: 30 + 425 days', '30 days this year and 425 over three years, the other Israeli presumption.'],
                ['US FEIE: 330 full days', 'Full days outside the US in any 12 months, for the Foreign Earned Income Exclusion.'],
                ['US substantial presence', 'Weighted US days over three years, for people who aren’t US citizens.'],
                ['Schengen: 90 in 180', 'Days in the Schengen area in any 180, with your last safe day.'],
                ['Every country and US state', 'Days in each, for the last 183 or 365 days or any calendar year.'],
              ].map(([title, body]) => (
                <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                  <h3 className="font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Record */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <SectionHeading eyebrow="Your record" title={<>A day-by-day record, <em>ready when you need it.</em></>}>
            Download every day and where you were as a PDF or a spreadsheet, for your accountant, a visa
            application or a residency audit.
          </SectionHeading>
          <div className="rounded-2xl border border-gray-200 bg-surface p-5 font-mono text-[13px] text-gray-700 shadow-[0_20px_60px_-30px_rgba(28,25,23,0.35)]" aria-hidden="true">
            <div className="flex items-center gap-2 text-ink font-sans font-semibold text-sm mb-3"><FileText className="w-4 h-4 text-brand" />Day record · 2026</div>
            {[
              ['Mar 6', 'Tel Aviv, Israel', 'Phone check-in'],
              ['Mar 7', 'New York, US', 'Google Calendar'],
              ['Mar 8', 'New York, US', 'Phone check-in'],
              ['Mar 9', 'New York, US', 'Phone check-in'],
              ['Mar 10', 'Boston, US', 'Phone check-in'],
            ].map(([d, place, src]) => (
              <div key={d} className="grid grid-cols-[4.5rem_1fr_auto] gap-3 py-1.5 border-t border-gray-100">
                <span className="text-gray-500">{d}</span><span className="truncate">{place}</span><span className="text-gray-400">{src}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Email signature */}
        <section className="border-t border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
            <div className="lg:order-2">
              <SectionHeading eyebrow="Email signature" title={<>Like &ldquo;Sent from my iPhone&rdquo;, <em>but where you are.</em></>}>
                Add one line to your email signature that shows the city you&rsquo;re in. It updates by itself as you
                travel, shows only trips you mark public, and never tracks who opens your mail.
              </SectionHeading>
            </div>
            <div className="lg:order-1 rounded-2xl border border-gray-200 bg-surface p-6 text-[15px] text-gray-700 shadow-[0_20px_60px_-30px_rgba(28,25,23,0.35)]" aria-hidden="true">
              <div className="text-xs text-gray-400 pb-3 mb-4 border-b border-gray-100">To: Dana &nbsp;·&nbsp; Subject: Coffee next week?</div>
              <p>Hi Dana, I&rsquo;m around Tuesday and Wednesday if you&rsquo;re free.</p>
              <p className="mt-4">Best,<br />Sam</p>
              <div className="mt-5 text-gray-400">--</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-gray-500">
                <PinEmoji />
                Currently in Lisbon, Portugal
              </div>
            </div>
          </div>
        </section>

        {/* Who */}
        <section className="border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="Who it's for" title={<>For anyone who has to <em>count days.</em></>} />
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                [Globe2, 'Dual citizens', 'Two passports, two tax systems. Know where you stand in both.'],
                [HomeIcon, 'Two homes', 'Splitting the year between places, and keeping each side under its line.'],
                [Plane, 'Nomads', 'A new country every few weeks, and visa clocks in each.'],
                [Briefcase, 'Executives', 'Always on a plane, with a finance team that needs the numbers.'],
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

        {/* Privacy */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="Privacy" title={<>Your days are <em>yours.</em></>} />
          <div className="mt-14 grid md:grid-cols-3 gap-4">
            {[
              ['City-level only', 'Waldo keeps the city and dates, never GPS tracks or your meeting details.'],
              ['Nothing shared', 'Waldo never emails anyone or posts anything. Sharing your city is off unless you turn it on.'],
              ['Delete any time', 'Remove a trip, disconnect your calendar or delete your account and everything with it.'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                <Lock className="w-5 h-5 text-brand" />
                <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-gray-200">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="FAQ" title={<>Questions, <em>answered.</em></>} />
            <Accordion type="single" collapsible className="mt-10">
              {[
                ['Is this tax advice?', 'No. Waldo counts days so you can plan and keep a record. Residency also depends on things like where your home and family are, so check your situation with an advisor.'],
                ['How does Waldo know where I was?', 'The iPhone app logs your city each day in the background. Your Google Calendar adds flights, hotel stays and trips, past and planned. Days with nothing logged count where you last were, and are marked so you can check them.'],
                ['Do I need both the app and my calendar?', 'No. Either one works, and you can add trips by hand. Together they fill each other’s gaps: the phone for where you actually were, the calendar for where you’re going.'],
                ['When is the iPhone app out?', 'Soon. Until then everything works on the web with Google Calendar, and your days carry over when you install the app.'],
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
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 sm:px-6 pb-24">
          <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2rem] bg-[#E0243A] px-6 py-16 md:py-24 text-center text-white">
            <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" aria-hidden="true" />
            <div className="relative">
              <h2 className="font-display text-5xl md:text-7xl leading-[1.02]">
                Every day, every country. Counted.
              </h2>
              <Link
                to={SIGN_UP}
                className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
              >
                Start counting <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

// The 📍 emoji as drawn in the signature image (Twemoji, CC-BY 4.0).
function PinEmoji() {
  return (
    <svg viewBox="0 0 36 36" className="w-4 h-4 shrink-0">
      <ellipse cx="18" cy="34.5" fill="#292F33" rx="4" ry="1.5" />
      <path fill="#99AAB5" d="M14.339 10.725S16.894 34.998 18.001 35c1.106.001 3.66-24.275 3.66-24.275h-7.322z" />
      <circle cx="18" cy="8" r="8" fill="#DD2E44" />
    </svg>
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

// "Coming soon" stand-in for an App Store button until the iPhone app is live.
function AppStoreSoon() {
  return (
    <span className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full border border-gray-300 text-gray-700 cursor-default select-none">
      <Smartphone className="w-5 h-5" />
      <span className="text-left leading-tight">
        <span className="block text-[10px] uppercase tracking-wider text-gray-500">Coming soon</span>
        <span className="block text-sm font-medium">iPhone app</span>
      </span>
    </span>
  );
}

function SourceCard({ icon: Icon, label, badge, title, points }) {
  return (
    <div className="rounded-3xl border border-gray-200 bg-surface p-7">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center"><Icon className="w-[18px] h-[18px]" /></span>
        <span className="text-sm font-semibold text-ink">{label}</span>
        {badge && <span className="ml-auto text-[11px] font-medium rounded-full bg-gray-100 text-gray-600 px-2 py-0.5">{badge}</span>}
      </div>
      <h3 className="mt-5 text-2xl font-semibold text-ink">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {points.map((p) => (
          <li key={p} className="flex gap-2.5 text-gray-600"><Check className="w-4 h-4 text-brand shrink-0 mt-1" />{p}</li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Illustration: the Days screen on a phone, built from markup so it follows
// the light/dark theme. The numbers are an example, not anyone's data.
// ---------------------------------------------------------------------------

const FLAGS = { IL: '🇮🇱', US: '🇺🇸', GB: '🇬🇧', PT: '🇵🇹' };

const MOCK_COUNTRIES = [
  { name: 'Israel', code: 'IL', days: 141 },
  { name: 'United States', code: 'US', days: 96 },
  { name: 'Portugal', code: 'PT', days: 23 },
  { name: 'United Kingdom', code: 'GB', days: 9 },
];

// March 2026 (the 1st is a Sunday), the country or countries of each day.
// A travel day shows both flags. Days after MOCK_TODAY are planned trips.
const MOCK_TODAY = 19;
const MOCK_MONTH = [
  ['IL'], ['IL'], ['IL'], ['IL'], ['IL'], ['IL'], ['IL', 'US'],
  ['US'], ['US'], ['US'], ['US'], ['US'], ['US'], ['US', 'GB'],
  ['GB'], ['GB'], ['GB', 'IL'], ['IL'], ['IL'], ['IL'], ['IL'],
  ['IL'], ['IL'], ['IL'], ['IL', 'PT'], ['PT'], ['PT'], ['PT'],
];

function FlagDay({ day, codes }) {
  const today = day === MOCK_TODAY;
  const planned = day > MOCK_TODAY;
  return (
    <div
      className={cn(
        'rounded-lg flex flex-col items-center pt-1 pb-1.5 gap-0.5',
        today ? 'bg-brand/10 ring-1 ring-brand/40' : 'bg-gray-50',
        planned && 'border border-dashed border-gray-300 bg-transparent',
      )}
    >
      <span className={cn('text-[10px] leading-none tabular-nums', today ? 'text-brand font-semibold' : planned ? 'text-gray-400' : 'text-gray-600')}>{day}</span>
      <span className={cn('flex h-4 items-center text-[13px] leading-none', planned && 'opacity-50')}>
        {codes.map((c, i) => <span key={c} className={cn(i > 0 && '-ml-1.5')}>{FLAGS[c]}</span>)}
      </span>
    </div>
  );
}

function DaysPhone() {
  return (
    <div className="relative w-full max-w-[22rem] mx-auto animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      <div className="rounded-[2.75rem] border-[10px] border-ink bg-paper shadow-[0_40px_90px_-30px_rgba(28,25,23,0.45)] overflow-hidden">
        <div className="h-6 flex justify-center pt-1.5"><span className="w-20 h-4 rounded-full bg-ink" /></div>
        <div className="px-4 pb-5 pt-2 space-y-3">
          <div className="flex items-end justify-between">
            <p className="font-display text-3xl text-ink leading-none">Days</p>
            <p className="text-xs text-gray-500">2026</p>
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 px-4 py-3 flex items-center gap-3">
            <Navigation className="w-4 h-4 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Today: Tel Aviv</p>
              <p className="text-[11px] text-gray-500">Logged automatically · 8:02 AM</p>
            </div>
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 p-3">
            <div className="flex items-baseline justify-between px-0.5 mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">March 2026</p>
              <p className="text-[10px] text-gray-400">Dashed: planned</p>
            </div>
            <div className="grid grid-cols-7 gap-1 mb-1 text-center text-[9px] font-medium text-gray-400">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {MOCK_MONTH.map((codes, i) => <FlagDay key={i} day={i + 1} codes={codes} />)}
            </div>
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 divide-y divide-gray-100">
            {MOCK_COUNTRIES.map((c) => (
              <div key={c.name} className="flex items-center gap-2.5 px-4 py-2">
                <span className="text-base leading-none">{FLAGS[c.code]}</span>
                <span className="text-sm text-ink flex-1">{c.name}</span>
                <span className="text-sm font-semibold text-ink tabular-nums">{c.days}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 px-4 py-3">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold text-ink">Israel: 183 days</p>
              <p className="text-sm text-ink"><span className="font-semibold">164</span><span className="text-gray-400"> / 183</span></p>
            </div>
            <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden flex">
              <span className="h-full bg-brand" style={{ width: '77%' }} />
              <span className="h-full bg-brand/40" style={{ width: '12.5%' }} />
            </div>
            <p className="mt-1.5 text-[11px] text-gray-600">18 more days stays under 183</p>
          </div>
        </div>
      </div>

      <div className="absolute -top-5 -right-2 sm:-right-16 w-52 rounded-2xl bg-ink text-paper shadow-xl px-4 py-3 animate-float">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><CalendarDays className="w-3 h-3" />From your calendar</p>
        <p className="mt-1 text-sm leading-snug">TLV → LIS, Mar 25 · counted as planned</p>
      </div>
    </div>
  );
}
