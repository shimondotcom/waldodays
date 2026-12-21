import { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, BookOpen, Briefcase, CalendarDays, Check, Github, Home as HomeIcon, Link2, Lock, Mail, MapPin, Menu, MessageSquare, Navigation, Plane, Smartphone, Users, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { cn } from '@/lib/utils';
import { CONTACT_EMAIL } from '@/content/legal';
import { LICENSOR, REPO_URL, SELF_HOST_INCLUDES, SELF_HOST_PLANS, SELF_HOSTING_GUIDE_URL, TRIAL_DAYS as SELF_HOST_TRIAL_DAYS } from '@/content/selfHost';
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
  { href: '#privacy', label: 'Privacy' },
  { href: '#days', label: 'Day counting' },
  { href: '#open-source', label: 'Open source' },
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
    document.title = 'Waldo – let people know which city you’re in, never your exact location.';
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
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-full text-gray-600 hover:text-ink hover:bg-gray-100 transition-colors"
              aria-label="Waldo on GitHub"
              title="Waldo is open source. View it on GitHub"
            >
              <Github className="w-5 h-5" />
            </a>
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

          <div className="md:hidden flex items-center gap-1 -mr-2">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-full text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="Waldo on GitHub"
          >
            <Github className="w-5 h-5" />
          </a>
          <button
            className="p-2 rounded-full text-gray-700 hover:bg-gray-100 transition-colors"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          </div>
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600">
                  <MapPin className="w-3.5 h-3.5 text-brand" />
                  Your city, never your exact location
                </span>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper hover:bg-ink/85 transition-colors"
                >
                  <Github className="w-3.5 h-3.5" />
                  Open source
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </a>
              </div>
              <h1 className="font-display text-[3.1rem] leading-[1.02] sm:text-6xl lg:text-[4.1rem] mt-6 text-ink">
                Let people know where you are.
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Waldo shares the city you&rsquo;re in: in your email signature, your Slack status and your profile
                link, and in a short email to the people you pick when you land somewhere new. It updates itself from your Google Calendar,
                and nobody needs an app to see it.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Share my city
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <AppStoreSoon />
              </div>
              <p className="mt-5 text-sm text-gray-500">
                {BILLING_ENABLED ? `${TRIAL_DAYS > 0 ? `${TRIAL_DAYS} days free, then ` : ''}$${PRICES.year} a year.` : 'Free while in beta.'} Works on the web today.
              </p>
            </div>

            <ProfilePhone />
          </div>
        </section>

        {/* Strip */}
        <section className="border-y border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm text-gray-700">
            {[
              [MapPin, 'City only, never exact location'],
              [MessageSquare, 'Your email signature and Slack status'],
              [Plane, 'An email when you land'],
              [Users, 'Nobody needs an app'],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-brand shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* Where people see it */}
        <section id="how" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="How it works" title={<>Four places people see <em>where you are.</em></>}>
            Set it up once. When your city changes, all four change with it.
          </SectionHeading>
          <div className="mt-14 grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <SourceCard
              icon={Mail}
              label="Email signature"
              title="Every email says where you are"
              points={[
                'One line under your name: “Currently in Lisbon, Portugal”',
                'Works in Gmail, Outlook and Apple Mail',
                'Never tracks who opens your mail',
              ]}
            />
            <SourceCard
              icon={MessageSquare}
              label="Slack status"
              title="Your team sees your city"
              points={[
                'Your status becomes “🇵🇹 Lisbon, Portugal” and changes when you travel',
                'Next to your name in every channel and DM',
                'A status you set yourself, like “In a meeting”, is left alone',
              ]}
            />
            <SourceCard
              icon={Link2}
              label="Profile link"
              title="A link that always answers “where are you?”"
              points={[
                'Put it in your bio, on LinkedIn or on your website',
                'Shows only where you are now, never past trips',
                'Visitors can ask for an email when you move, and you approve each one',
              ]}
            />
            <SourceCard
              icon={Plane}
              label="Arrival emails"
              title="Your people hear when you land"
              points={[
                'The people you add get one short email: “Miguel is now in Lisbon”',
                'Friends there know to say hi, clients know to book a meeting',
                'One click to unsubscribe, no account needed',
              ]}
            />
          </div>
        </section>

        {/* Email signature */}
        <section className="border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
            <div className="lg:order-2">
              <SectionHeading eyebrow="Email signature" title={<>Like &ldquo;Sent from my iPhone&rdquo;, <em>but where you are.</em></>}>
                Add one line to your email signature that shows the city you&rsquo;re in. It updates by itself as you
                travel, so the people you write to always know which time zone you&rsquo;re in and whether you&rsquo;re in town.
              </SectionHeading>
            </div>
            <div className="lg:order-1 rounded-2xl border border-gray-200 bg-surface p-6 text-[15px] text-gray-700 shadow-[0_20px_60px_-30px_rgba(28,25,23,0.35)]" aria-hidden="true">
              <div className="text-xs text-gray-400 pb-3 mb-4 border-b border-gray-100">To: Dana &nbsp;·&nbsp; Subject: Coffee next week?</div>
              <p>Hi Dana, I&rsquo;m around Tuesday and Wednesday if you&rsquo;re free.</p>
              <p className="mt-4">Best,<br />Miguel</p>
              <div className="mt-5 text-gray-400">--</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-gray-500">
                <PinEmoji />
                Currently in Lisbon, Portugal
              </div>
            </div>
          </div>
        </section>

        {/* Slack status */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <SectionHeading eyebrow="Slack status" title={<>Your team knows your city <em>without asking.</em></>}>
            Connect Slack once and Waldo keeps your status set to the city you&rsquo;re in, with its flag. Remote
            teammates see your time zone and whether you&rsquo;re in town next to your name, everywhere in Slack.
          </SectionHeading>
          <div className="rounded-2xl border border-gray-200 bg-surface p-5 shadow-[0_20px_60px_-30px_rgba(28,25,23,0.35)]" aria-hidden="true">
            <div className="text-xs text-gray-400 pb-3 mb-1 border-b border-gray-100"># team-product</div>
            {[
              ['D', 'Dana Cohen', '🇮🇱 Tel Aviv, Israel', 'Pushed the new onboarding to staging.'],
              ['M', 'Miguel Rivera', '🇵🇹 Lisbon, Portugal', 'Landed. Anyone around for lunch tomorrow?'],
              ['M', 'Maya Patel', '🇺🇸 New York, US', 'Nice! I’m there in March.'],
            ].map(([initial, name, status, text]) => (
              <div key={name} className="flex gap-3 py-3">
                <span className="flex w-9 h-9 shrink-0 items-center justify-center rounded-lg bg-ink text-paper text-sm font-semibold">{initial}</span>
                <div className="min-w-0">
                  <p className="text-sm"><span className="font-semibold text-ink">{name}</span> <span className="text-gray-500">{status}</span></p>
                  <p className="text-sm text-gray-700">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Keeps itself current */}
        <section className="border-t border-gray-200"><div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="Always current" title={<>Your city changes <em>when you do.</em></>}>
            No checking in. Your calendar knows where you&rsquo;re going and your phone knows where you are, so Waldo
            keeps your city up to date by itself.
          </SectionHeading>
          <div className="mt-14 grid md:grid-cols-2 gap-4">
            <SourceCard
              icon={CalendarDays}
              label="Google Calendar"
              title="Picks up your trips"
              points={[
                'Flights, hotel stays and TripIt plans become stops',
                'Your city switches on the day you land',
                'You check new trips before anyone hears about them',
              ]}
            />
            <SourceCard
              icon={Navigation}
              label="iPhone app"
              badge="Coming soon"
              title="Notices when you arrive"
              points={[
                'Turn on automatic logging once',
                'Your city updates when you land, even when Waldo is closed',
                'Only the city and country are kept, never a precise location',
              ]}
            />
          </div>
          <p className="mt-6 text-sm text-gray-500">Or type your city in by hand. It takes five seconds.</p>
        </div></section>

        {/* Not a blue dot */}
        <section id="privacy" className="scroll-mt-20 border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="Privacy" title={<>Your city, <em>not your blue dot.</em></>}>
              Live location apps are for family. Waldo is for everyone else: coworkers, clients and friends who just
              need to know which city you&rsquo;re in.
            </SectionHeading>
            <div className="mt-14 overflow-hidden rounded-2xl border border-gray-200 bg-surface">
              <div className="grid grid-cols-[1fr_1fr_1fr] text-sm">
                <div className="px-5 py-3 bg-gray-50 font-semibold text-gray-500" />
                <div className="px-5 py-3 bg-gray-50 font-semibold text-gray-500">Live location sharing</div>
                <div className="px-5 py-3 bg-brand/[0.06] font-semibold text-ink">Waldo</div>
                {[
                  ['What people see', 'Your exact spot, live', 'The city you’re in'],
                  ['Who it’s for', 'Family and close friends', 'Coworkers, clients, friends, anyone'],
                  ['What they need', 'The same app and an account', 'An email inbox or a link'],
                  ['When you land', 'Nothing, unless they look', 'A short email to the people you pick'],
                ].map(([label, them, us]) => (
                  <Fragment key={label}>
                    <div className="px-5 py-3.5 border-t border-gray-100 font-medium text-ink">{label}</div>
                    <div className="px-5 py-3.5 border-t border-gray-100 text-gray-600">{them}</div>
                    <div className="px-5 py-3.5 border-t border-gray-100 bg-brand/[0.03] text-ink">{us}</div>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className="mt-4 grid md:grid-cols-3 gap-4">
              {[
                ['City-level only', 'Waldo keeps the city and dates, never GPS tracks, addresses or your meeting details.'],
                ['You choose who', 'Only people you add get arrival emails. Anyone who asks through your profile waits for your OK.'],
                ['Delete any time', 'Remove a trip, a person, your calendar or your whole account and everything with it.'],
              ].map(([title, body]) => (
                <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                  <Lock className="w-5 h-5 text-brand" />
                  <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Who */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="Who it's for" title={<>For people who are <em>hard to pin down.</em></>} />
          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              [Users, 'Remote teams', 'Know who’s in which city and time zone, without asking in every thread.'],
              [Briefcase, 'Consultants and sales', 'Clients see you’re in town and book the meeting.'],
              [Plane, 'Frequent travelers', 'Friends in the city you just landed in know to say hi.'],
              [HomeIcon, 'Family far away', 'Parents and siblings know where you are, without tracking you.'],
            ].map(([Icon, title, body]) => (
              <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                <Icon className="w-5 h-5 text-brand" />
                <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Day counting, the bonus */}
        <section id="days" className="scroll-mt-20 border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28 grid lg:grid-cols-[1fr_1fr] gap-14 items-center">
            <div>
              <SectionHeading eyebrow="Also included" title={<>And it counts <em>your days.</em></>}>
                Because Waldo knows where you&rsquo;ve been, it also counts your days in every country and US state,
                with days left for tax residency and visa rules, and a day-by-day record you can download.
              </SectionHeading>
              <ul className="mt-8 space-y-2.5">
                {[
                  '183-day rule, and Israel’s 30 + 425 days',
                  'US FEIE 330 full days and substantial presence',
                  'Schengen 90 in 180, with your last safe day',
                  'PDF or spreadsheet record for your accountant',
                ].map((p) => (
                  <li key={p} className="flex gap-2.5 text-gray-600"><Check className="w-4 h-4 text-brand shrink-0 mt-1" />{p}</li>
                ))}
              </ul>
            </div>
            <DaysPhone />
          </div>
        </section>

        {/* Open source */}
        <section id="open-source" className="scroll-mt-20 border-t border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <div className="grid lg:grid-cols-[1.1fr_1fr] gap-10 items-end">
              <SectionHeading eyebrow="Open source" title={<>Read the code. <em>Run your own.</em></>}>
                All of Waldo is on GitHub: the app, the database rules, the calendar matching and every email.
                Use it here on waldodays.com, or run it on your own servers with a self-hosting license.
              </SectionHeading>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-ink text-white text-sm font-semibold hover:bg-ink/90 transition-colors"
                >
                  <Github className="w-4 h-4" /> View on GitHub
                </a>
                <a
                  href={SELF_HOSTING_GUIDE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full border border-gray-300 bg-surface text-ink text-sm font-semibold hover:border-gray-400 transition-colors"
                >
                  <BookOpen className="w-4 h-4" /> Self-hosting guide
                </a>
              </div>
            </div>

            <div className="mt-14 grid md:grid-cols-3 gap-4">
              {SELF_HOST_PLANS.map((plan) => {
                const href = plan.checkoutUrl
                  || `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Waldo self-hosting license (${plan.name})`)}`;
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      'rounded-2xl border bg-surface p-6 flex flex-col',
                      plan.featured ? 'border-brand ring-1 ring-brand' : 'border-gray-200',
                    )}
                  >
                    <p className="text-sm font-semibold text-ink">{plan.name}</p>
                    <p className="mt-3 font-display text-5xl text-ink">
                      ${plan.price}<span className="text-base font-sans text-gray-500"> / year</span>
                    </p>
                    <p className="mt-2 text-sm font-medium text-brand">{plan.accounts}</p>
                    <p className="mt-2 text-gray-600 leading-relaxed">{plan.blurb}</p>
                    <ul className="mt-5 space-y-2 text-sm text-gray-600 flex-1">
                      {SELF_HOST_INCLUDES.map((item) => (
                        <li key={item} className="flex gap-2"><Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />{item}</li>
                      ))}
                    </ul>
                    <a
                      href={href}
                      className={cn(
                        'mt-6 inline-flex items-center justify-center gap-2 h-11 rounded-full text-sm font-semibold transition-colors',
                        plan.featured ? 'bg-brand text-white hover:bg-brand/90' : 'border border-gray-300 text-ink hover:border-gray-400',
                      )}
                    >
                      Get a {plan.name} license <ArrowRight className="w-4 h-4" />
                    </a>
                  </div>
                );
              })}
            </div>
            <p className="mt-6 text-sm text-gray-500 leading-relaxed max-w-3xl">
              Free for development and testing, and free to run for {SELF_HOST_TRIAL_DAYS} days while you try it.
              Licensed under the Business Source License; each version becomes Apache 2.0 four years after release.
              Licenses are sold by {LICENSOR}.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-gray-200">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="FAQ" title={<>Questions, <em>answered.</em></>} />
            <Accordion type="single" collapsible className="mt-10">
              {[
                ['Can people see exactly where I am?', 'No. Waldo only ever shares the city and country, never your street, your building or a live dot on a map. Waldo doesn’t keep a precise location to share.'],
                ['Who sees where I am?', 'Anyone who gets an email from you sees your signature line, your Slack workspace sees your status, and anyone with your profile link sees your current city. Arrival emails go only to people you add, plus people who ask through your profile and you approve. Your past trips stay private.'],
                ['Do they need Waldo?', 'No. Your signature, your profile and arrival emails work for anyone, with no app or account. Every arrival email has a one-click unsubscribe.'],
                ['How does Waldo know where I am?', 'Your Google Calendar adds flights, hotel stays and trips, and you check new ones before they’re shared. You can also type your city in by hand. The iPhone app, coming soon, will notice when you land.'],
                ['Does it still count my days?', 'Yes. The Days tab counts your days in every country and US state, with days left for the 183-day rule, FEIE, Schengen and other tests, and exports a record. It’s a day counter, not tax advice.'],
                ['What does it cost?', !BILLING_ENABLED
                  ? `Free while in beta. After that it's $${PRICES.year} a year.`
                  : `$${PRICES.year} a year or $${PRICES.month} a month${TRIAL_DAYS > 0 ? `, free for the first ${TRIAL_DAYS} days` : ''}.`],
                ['Is Waldo open source?', `The code is public on GitHub for anyone to read and change, under the Business Source License (each version turns Apache 2.0 after four years). You can run your own copy for free while you develop and test it, and for ${SELF_HOST_TRIAL_DAYS} days in production; after that a self-hosting license starts at $${SELF_HOST_PLANS[0].price} a year.`],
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
                Where are you right now?
              </h2>
              <p className="mt-5 text-lg text-white/85">Let your people know, without telling them more.</p>
              <Link
                to={SIGN_UP}
                className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
              >
                Share my city <ArrowRight className="w-4 h-4" />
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
// Illustration: a public profile on a phone (what anyone with your link sees),
// with the arrival email your people get. Example data, not anyone's.
// ---------------------------------------------------------------------------

function ProfilePhone() {
  return (
    <div className="relative w-full max-w-[22rem] mx-auto animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      <div className="rounded-[2.75rem] border-[10px] border-ink bg-paper shadow-[0_40px_90px_-30px_rgba(28,25,23,0.45)] overflow-hidden">
        <div className="h-6 flex justify-center pt-1.5"><span className="w-20 h-4 rounded-full bg-ink" /></div>
        <div className="mx-auto mt-1 w-fit rounded-full bg-gray-100 px-3 py-1 text-[11px] text-gray-500">waldodays.com/u/miguel</div>

        {/* Mirrors the real /u/ page (PublicProfile.jsx): header, avatar, name,
            current city, and the subscribe card. */}
        <div className="mt-2 border-b border-gray-200 px-4 h-11 flex items-center justify-between">
          <Logo className="h-5" />
          <span className="text-[10px] font-medium bg-ink text-paper px-2.5 py-1 rounded-full">Start your own</span>
        </div>

        <div className="px-4 pt-7 pb-8">
          <div className="text-center">
            <span className="mx-auto flex w-16 h-16 items-center justify-center rounded-full bg-brand text-white text-2xl border-4 border-surface shadow-md">M</span>
            <p className="mt-3 font-display text-3xl text-ink leading-tight">Miguel Rivera</p>
            <p className="mt-1.5 flex items-center justify-center gap-1 text-xs font-medium text-brand">
              <MapPin className="w-3.5 h-3.5" /> Currently in Lisbon, Portugal
            </p>
          </div>

          <div className="mt-6 rounded-2xl bg-surface border border-gray-200 shadow-sm p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-900"><Bell className="w-3.5 h-3.5 text-brand" />Get Miguel&rsquo;s updates</p>
            <p className="mt-1 text-[11px] leading-snug text-gray-400">An email when Miguel arrives somewhere new. Unsubscribe anytime.</p>
            <div className="mt-3 flex gap-2">
              <span className="flex-1 h-8 rounded-md border border-gray-200 px-2.5 text-[11px] text-gray-400 flex items-center">your@email.com</span>
              <span className="h-8 px-3 rounded-md bg-brand text-white text-[11px] font-medium flex items-center">Subscribe</span>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -top-5 -right-2 sm:-right-16 w-56 rounded-2xl bg-ink text-paper shadow-xl px-4 py-3 animate-float">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><Mail className="w-3 h-3" />Email to Miguel&rsquo;s people</p>
        <p className="mt-1 text-sm leading-snug">Miguel is now in Lisbon ✈️</p>
      </div>
      <div className="absolute -bottom-6 -left-2 sm:-left-14 rounded-2xl bg-surface border border-gray-200 shadow-xl px-4 py-3 text-xs text-gray-500">
        <p className="text-gray-400">--</p>
        <p className="mt-0.5 flex items-center gap-1.5"><PinEmoji />Currently in Lisbon, Portugal</p>
      </div>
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
