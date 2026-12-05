import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, Check, CheckCheck, Code2, Eye, Link2, Mail, MapPin, Menu, Reply, Sparkles,
  Twitter, Users, X,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import NewsletterSignup from '@/components/proximity/NewsletterSignup';
import { cn } from '@/lib/utils';
import { BILLING_ENABLED, FREE_CONNECTION_LIMIT, MAX_CONNECTIONS, PLUS_PRICES } from '../../supabase/functions/_shared/plans.js';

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
    document.title = 'Waldo – tells your people where you are';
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
              <h1 className="font-display text-[3.25rem] leading-[1.02] sm:text-6xl md:text-[4.75rem] mt-6 text-ink">
                You land. <em className="text-brand">Your people know.</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Connect your Google Calendar and Waldo finds your trips. On the day you arrive, it emails
                the people you chose, so friends who live there know you're in town. Nothing to post, and
                nothing to remember.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Get started
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center h-12 px-7 rounded-full border border-gray-300 text-gray-800 font-medium hover:bg-surface transition-colors"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-5 text-sm text-gray-500">{BILLING_ENABLED ? `Free for up to ${FREE_CONNECTION_LIMIT} people.` : 'Free while in beta.'} Your friends never need an app or an account.</p>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* Principles strip */}
        <section className="border-y border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm text-gray-700">
            {[
              [CalendarDays, 'Trips found in your calendar'],
              [Mail, 'An email the day you land'],
              [Users, 'Friends need no app'],
              [Eye, 'See who got it'],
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
          <SectionHeading eyebrow="How it works" title={<>Connect once. <em>Waldo does the telling.</em></>}>
            You already put your trips in your calendar. Waldo reads them and lets your people know, so you
            don't have to.
          </SectionHeading>
          <ol className="mt-16 grid md:grid-cols-3 gap-10 md:gap-8">
            {[
              {
                n: '01',
                title: 'Connect Google Calendar',
                body: 'Waldo looks for trips: flights, hotel stays, multi-day events in another city. Each one goes into your travel journal. Or add trips by hand.',
              },
              {
                n: '02',
                title: 'Pick your people',
                body: "Family, friends, the people you'd want to see on the road: anyone with an email address. They don't need an account or an app.",
              },
              {
                n: '03',
                title: 'When you land, they get an email',
                body: 'On the day you arrive, everyone you picked hears from you: "Maya is in Lisbon, Dec 10–14." If they reply, it comes straight to your inbox.',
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

        {/* Why email */}
        <section id="why" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 pb-24 md:pb-32">
          <div className="grid md:grid-cols-2 gap-14 items-start">
            <SectionHeading eyebrow="Why email" title={<>They actually <em>get it.</em></>}>
              A post on a feed reaches whoever the algorithm picks. An email reaches everyone you chose,
              from you, in the inbox they already check. And Waldo shows you who got it and who opened it.
            </SectionHeading>
            <div className="rounded-3xl border border-gray-200 bg-surface overflow-hidden">
              <div className="grid grid-cols-2 text-xs font-semibold uppercase tracking-wider">
                <div className="px-4 sm:px-5 py-4 text-gray-500 border-b border-gray-200">Posting it</div>
                <div className="px-4 sm:px-5 py-4 text-brand border-b border-l border-gray-200">Waldo</div>
              </div>
              {[
                ['You have to remember to post', 'Your calendar already knows'],
                ['An algorithm picks who sees it', 'Everyone you chose gets it'],
                ['Buried between ads and reels', 'Its own email, from you'],
                ['Friends need the app', 'Friends just need an inbox'],
                ['You never know who saw it', 'See who got it and who opened it'],
              ].map(([them, us]) => (
                <div key={us} className="grid grid-cols-2 text-sm">
                  <div className="px-4 sm:px-5 py-4 text-gray-500 border-b border-gray-200 flex gap-2">
                    <X className="w-4 h-4 shrink-0 mt-0.5 text-gray-400" />{them}
                  </div>
                  <div className="px-4 sm:px-5 py-4 text-ink border-b border-l border-gray-200 flex gap-2">
                    <Check className="w-4 h-4 shrink-0 mt-0.5 text-brand" />{us}
                  </div>
                </div>
              ))}
              <div className="px-4 sm:px-5 py-4 text-xs text-gray-500 flex items-center gap-2">
                <Reply className="w-3.5 h-3.5 shrink-0" /> Waldo emails when you arrive somewhere new, and anyone can unsubscribe in one click.
              </div>
            </div>
          </div>
        </section>

        {/* Friends in town */}
        <section id="friends" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32 grid md:grid-cols-2 gap-14 items-center">
            <SectionHeading eyebrow="Friends in town" title={<>Coming to their city? <em>They'll know.</em></>}>
              Friends who live where you're going find out you're in town, so the coffee actually happens.
              Ask people where they live with one link, and Waldo tells you who's around when you get there.
            </SectionHeading>
            <div className="rounded-3xl border border-gray-200 bg-paper p-6 md:p-7 [&>*:first-child]:mt-0">
              <AlertMock />
              <HomeBaseMock />
            </div>
          </div>
        </section>

        {/* Days per country */}
        <section id="days" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <div className="grid md:grid-cols-2 gap-14 items-center">
            <div>
              <SectionHeading eyebrow="For visas and tax" title={<>Count your days, <em>without a spreadsheet.</em></>}>
                Every trip lands in your journal, so Waldo can count the days you've spent in each country
                and US state. Handy when a visa or your tax residency depends on it.
              </SectionHeading>
              <p className="mt-5 text-sm text-gray-500">
                {BILLING_ENABLED ? 'Part of Waldo Plus.' : 'Part of Waldo Plus, and free while in beta.'}
              </p>
            </div>
            <div className="rounded-3xl border border-gray-200 bg-surface p-6 md:p-7 [&>*:first-child]:mt-0">
              <CalendarMock />
            </div>
          </div>
        </section>

        {/* Features bento */}
        <section id="features" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
            <SectionHeading eyebrow="Features" title={<>A travel journal <em>that keeps itself.</em></>}>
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
                Location apps watch your phone all day. Waldo never does. It finds trips in your calendar,
                and all your people ever see is the city and the dates.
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
              ['How does Waldo find my trips?', 'Connect your Google Calendar and Waldo looks for flights, hotel stays and multi-day events in another city. Each trip goes into your travel journal. You can also add trips by hand.'],
              ['When do my people hear about it?', 'On the day you arrive. Everyone you picked gets one short email with the city and your dates, like "Maya is in Lisbon, Dec 10–14".'],
              ['Can I keep a trip to myself?', "Yes. Turn off automatic sharing and each trip from your calendar waits in your journal until you tap Share. Tap 'Not this one' and it's gone for good."],
              ['Why email, and not a post or an app?', "Because they actually get it. A feed decides who sees your post, and most friends never do. An email goes to everyone you chose, and Waldo shows you who got it and who opened it."],
              ['Do my friends need to sign up?', 'No. Anyone you add gets your emails and can unsubscribe with one click. They only need an account if they want to share their own trips.'],
              ['Will my friends get too many emails?', 'No. They hear from Waldo when you arrive somewhere new, not every time your calendar changes. Anyone can unsubscribe with one click.'],
              ['Can my friends reply?', 'Yes. Emails come from your name, and replying writes back to you directly, like any other email.'],
              ['How precise is the location?', 'City-level. Waldo never tracks your phone. It takes the city from your calendar, or from what you type in.'],
              ['Who can see where I am?', 'Only the people you add, and you can hide any trip or connection. Your public profile is optional.'],
              ['What does it cost?', !BILLING_ENABLED
                ? `Waldo is free while it's in beta, with everything included: calendar sync, the delivery report, nudges, days per country and up to ${MAX_CONNECTIONS} people. After the beta it stays free for up to ${FREE_CONNECTION_LIMIT} people, and Waldo Plus adds the extras. See the pricing page.`
                : `Waldo is free for up to ${FREE_CONNECTION_LIMIT} people, and every arrival email goes to everyone you add on every plan. Waldo Plus ($${PLUS_PRICES.month} a month or $${PLUS_PRICES.year} a year) adds up to ${MAX_CONNECTIONS} people, days per country for visas and tax, a delivery report showing who got each email and who opened it, and nudges for anyone who missed one. See the pricing page for details.`],
              ['Can I see who got it?', 'Mostly. Waldo shows who each email was delivered to and who opened it. Opens are approximate: some mail apps open emails automatically and others block the signal, so treat "opened" as a strong hint, not proof.'],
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
                Going somewhere soon?
              </h2>
              <p className="mt-5 text-lg text-white/85 max-w-md mx-auto">
                Connect your calendar in a minute. Your people will know when you land.
              </p>
              <Link
                to={SIGN_UP}
                className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
              >
                Get started free <ArrowRight className="w-4 h-4" />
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

function Avatars({ letters, size = 'w-7 h-7' }) {
  const colors = ['bg-stone-700', 'bg-brand', 'bg-stone-500', 'bg-stone-800', 'bg-stone-600'];
  return (
    <div className="flex -space-x-2">
      {letters.map((l, i) => (
        <span key={l} className={cn(size, 'rounded-full border-2 border-surface flex items-center justify-center text-[10px] font-semibold text-white', colors[i % colors.length])}>{l}</span>
      ))}
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="relative animate-fade-up [animation-delay:150ms] mb-10 md:mb-0" aria-hidden="true">
      <div className="relative rounded-[2rem] border border-gray-200 bg-surface shadow-[0_30px_80px_-30px_rgba(28,25,23,0.35)] overflow-hidden">
        <div className="flex items-center gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-gray-100">
          <span className="w-9 h-9 rounded-full bg-brand text-white text-sm font-semibold flex items-center justify-center shrink-0">M</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink truncate">Maya Cohen <span className="font-normal text-gray-500">via Waldo</span></p>
            <p className="text-xs text-gray-500">to you · Wednesday 9:41</p>
          </div>
          <Mail className="w-4 h-4 text-gray-400" />
        </div>
        <div className="px-5 sm:px-6 py-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand">Just arrived</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl leading-tight text-ink">Maya is in Lisbon</p>
          <div className="mt-4 rounded-2xl border border-gray-200 bg-paper px-5 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Now in</p>
            <p className="mt-1 font-display text-3xl sm:text-4xl leading-none text-ink">Lisbon</p>
            <p className="mt-1 text-sm text-gray-600">Portugal</p>
            <p className="mt-3 text-xs text-gray-500">Dec 10 – Dec 14 · 4 nights</p>
          </div>
          <p className="mt-4 text-sm text-gray-600 leading-relaxed">Nearby, or know someone who is? Reply and it goes straight to Maya.</p>
        </div>
      </div>

      <div className="hidden sm:block absolute -top-5 -right-5 rounded-2xl bg-surface/95 backdrop-blur border border-gray-200 shadow-lg px-4 py-3 animate-float max-w-[14rem]">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500"><CalendarDays className="w-3 h-3" />Found in your calendar</p>
        <p className="mt-1 text-sm text-ink leading-snug">Flight to Lisbon, Dec 10</p>
      </div>

      <div className="absolute -bottom-8 left-3 sm:-left-6 w-[78%] sm:w-72 rounded-2xl bg-surface border border-gray-200 shadow-xl p-4 animate-float [animation-delay:-3s]">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <Reply className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Sam replied</p>
            <p className="text-xs text-gray-500 mt-0.5">"I live 10 minutes away. Dinner Thursday?"</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Avatars letters={['A', 'J', 'N', 'R', 'S', 'T']} />
          <span className="text-xs text-gray-500">Delivered to all 24</span>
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
