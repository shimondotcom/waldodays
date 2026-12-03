import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Bell, CalendarDays, Camera, Check, CheckCheck, Code2, Eye, EyeOff, Home as HomeIcon,
  Link2, Mail, MapPin, Menu, Reply, Sparkles, Twitter, Users, X,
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
    document.title = 'Waldo – updates that actually reach your friends';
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
                No feed. No algorithm.
              </span>
              <h1 className="font-display text-[3.25rem] leading-[1.02] sm:text-6xl md:text-[4.75rem] mt-6 text-ink">
                Share your week. <em className="text-brand">Know they saw it.</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Post on social media and an algorithm decides which friends see it, somewhere between the
                ads and the strangers. Waldo emails your photos and updates straight to the people you
                choose, from you, and shows you who's seen them.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Share your first update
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
              [Mail, 'Straight to their inbox'],
              [EyeOff, 'No algorithm, no ads'],
              [Users, 'Friends need no app'],
              [Eye, "See who's seen it"],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-brand shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* Why Waldo: feed vs inbox */}
        <section id="why" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 pt-24 md:pt-32">
          <div className="grid md:grid-cols-2 gap-14 items-start">
            <SectionHeading eyebrow="Why Waldo" title={<>Posting isn't <em>the same as telling.</em></>}>
              On a feed, your photos compete with ads, reels and strangers, and most of your friends
              never see them. Waldo skips the feed. Each update goes to every person you picked, as an
              email from you that they can reply to.
            </SectionHeading>
            <div className="rounded-3xl border border-gray-200 bg-surface overflow-hidden">
              <div className="grid grid-cols-2 text-xs font-semibold uppercase tracking-wider">
                <div className="px-4 sm:px-5 py-4 text-gray-500 border-b border-gray-200">Social feeds</div>
                <div className="px-4 sm:px-5 py-4 text-brand border-b border-l border-gray-200">Waldo</div>
              </div>
              {[
                ['An algorithm picks who sees it', 'Everyone you chose gets it'],
                ['Buried between ads and reels', 'Its own email, from you'],
                ['Likes from whoever scrolls past', 'Replies go straight to you'],
                ['Friends need the app', 'Friends just need an inbox'],
                ['You never know who saw it', "See who got it and who's seen it"],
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
                <Reply className="w-3.5 h-3.5 shrink-0" /> Emails only go out when you share something, and anyone can unsubscribe in one click.
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <SectionHeading eyebrow="How it works" title={<>Post once. <em>Everyone gets it.</em></>}>
            Share a few photos and a few lines, and every person you picked gets them in their inbox. No feed to check, nothing for them to install.
          </SectionHeading>
          <ol className="mt-16 grid md:grid-cols-3 gap-10 md:gap-8">
            {[
              {
                n: '01',
                title: 'Add your people',
                body: "Friends, family, your community: anyone with an email address. They don't need an account or an app.",
              },
              {
                n: '02',
                title: 'Share your week',
                body: "Pick some photos, write a few lines and send. Each person gets an email from you, and if they reply, it comes straight back to your inbox. Traveling? Log the city and they'll hear about that too.",
              },
              {
                n: '03',
                title: "See who's seen it",
                body: 'Waldo shows who got each update and who opened it, and lets you nudge anyone who missed it. No guessing what the algorithm did.',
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

        {/* Features bento */}
        <section id="features" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
            <SectionHeading eyebrow="Features" title={<>Your updates, <em>and your travels.</em></>}>
              A simple way to keep your people in the loop, plus a record of where you've been that's yours to keep.
            </SectionHeading>

            <div className="mt-16 grid grid-cols-1 md:grid-cols-6 gap-4 md:gap-5">
              <FeatureCard
                className="md:col-span-4"
                icon={Camera}
                title="Photo updates"
                body="Up to 10 photos and a few lines about your week, emailed from you to everyone or just the people you pick."
              >
                <PhotoMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={CheckCheck}
                title="Know who saw it"
                body="Delivered and seen, person by person. Nudge anyone who missed it."
              >
                <SeenMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-4"
                icon={MapPin}
                title="Your travel log"
                body="Log a city when you travel and your people hear about it. Every stay, with nights counted for you. Import a CSV or export everything any time."
              >
                <JournalMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={Bell}
                title="Same-city alerts"
                body="Two connections in one city? You both get a nudge."
              >
                <AlertMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-2"
                icon={HomeIcon}
                title="Home bases"
                body="Ask friends where they live with one link, and see everyone on a map."
              >
                <HomeBaseMock />
              </FeatureCard>

              <FeatureCard
                className="md:col-span-4"
                icon={CalendarDays}
                title="A calendar of every day"
                body="See where you were on any date, and how many days you've spent in each country — handy for visas and tax residency."
              >
                <CalendarMock />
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
                Location apps watch you all day. Waldo waits for you to tell it something — and even
                then, it only ever keeps the city.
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
                ['Live GPS, all the time', 'The city, when you add it'],
                ['Runs in the background', 'Nothing runs on your phone'],
                ['Everyone in the circle sees all', 'Per-person visibility'],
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
                <Eye className="w-3.5 h-3.5 shrink-0" /> Mark any trip private and it stays in your journal only.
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
              ['Why not just post on Instagram or Facebook?', "Feeds decide who sees your post, and most friends never do. Waldo sends each update directly to the people you chose, so you know it reached them instead of hoping the algorithm showed it."],
              ['Do my friends need to sign up?', 'No. Anyone you add gets your updates by email and can unsubscribe with one click. They only need an account if they want to share their own travels.'],
              ['What can I share?', "Photos (up to 10 at a time) and a few lines about what's going on, sent to everyone or just the people you pick. You can also log the cities you visit, and Waldo tells your people when you arrive."],
              ['Will my friends get too many emails?', "Waldo only emails when you share something or arrive somewhere new, and photo updates are capped at five a day. Anyone can unsubscribe with one click."],
              ['Can my friends reply?', "Yes. Updates come from your name, and replying writes back to you directly, like any other email."],
              ['How precise is the location?', "City-level. Waldo never tracks your device in the background. If you ask it to, the app can suggest your current city, but it only saves the city name."],
              ['Who can see where I am?', 'Only the people you add, and you can hide any trip or connection. Your public profile is optional.'],
              ['What does it cost?', !BILLING_ENABLED
                ? `Waldo is free while it's in beta, with everything included: the delivery report, nudges and up to ${MAX_CONNECTIONS} people. After the beta it stays free for up to ${FREE_CONNECTION_LIMIT} people, and Waldo Plus adds the extras. See the pricing page.`
                : `Waldo is free for up to ${FREE_CONNECTION_LIMIT} people, and every update goes to everyone you add on every plan. Waldo Plus ($${PLUS_PRICES.month} a month or $${PLUS_PRICES.year} a year) adds up to ${MAX_CONNECTIONS} people, a delivery report showing who got each update and who's seen it, and nudges for anyone who missed one. See the pricing page for details.`],
              ['Can I see who read my update?', 'Mostly. Waldo shows who each update was delivered to and who opened it. Opens are approximate: some mail apps open emails automatically and others block the signal, so treat "seen" as a strong hint, not proof.'],
              ['Can I get my data out?', 'Yes. Export your whole travel history as CSV from the Location page, or delete your account and everything with it.'],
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
                What happened this week?
              </h2>
              <p className="mt-5 text-lg text-white/85 max-w-md mx-auto">
                Share your first update in under a minute. Everyone you add gets it in their inbox.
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

// Stand-ins for photos: warm gradients, so the page needs no image files.
const PHOTO_TONES = [
  'from-amber-200 via-orange-300 to-rose-400',
  'from-sky-200 via-cyan-300 to-teal-400',
  'from-rose-200 via-fuchsia-300 to-purple-400',
  'from-lime-200 via-emerald-300 to-teal-500',
  'from-orange-200 via-amber-300 to-yellow-400',
];

function PhotoTile({ tone, className }) {
  return <div className={cn('rounded-xl bg-gradient-to-br', PHOTO_TONES[tone % PHOTO_TONES.length], className)} />;
}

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
            <p className="text-xs text-gray-500">to you · Sunday 9:41</p>
          </div>
          <Mail className="w-4 h-4 text-gray-400" />
        </div>
        <div className="px-5 sm:px-6 py-5">
          <p className="font-display text-2xl sm:text-3xl leading-tight text-ink">Maya shared 5 photos</p>
          <p className="mt-2 text-sm text-gray-600 leading-relaxed">
            Finally made it to the beach on Tuesday, and Noa's birthday dinner went until 2am. Miss you all.
          </p>
          <div className="mt-4 grid grid-cols-3 grid-rows-2 gap-2 h-44 sm:h-52">
            <PhotoTile tone={0} className="col-span-2 row-span-2" />
            <PhotoTile tone={1} />
            <PhotoTile tone={2} />
          </div>
        </div>
      </div>

      <div className="hidden sm:block absolute -top-5 -right-5 rounded-2xl bg-surface/95 backdrop-blur border border-gray-200 shadow-lg px-4 py-3 animate-float max-w-[14rem]">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500"><Reply className="w-3 h-3" />Sam replied</p>
        <p className="mt-1 text-sm text-ink leading-snug">So jealous. Call me this week!</p>
      </div>

      <div className="absolute -bottom-8 left-3 sm:-left-6 w-[78%] sm:w-72 rounded-2xl bg-surface border border-gray-200 shadow-xl p-4 animate-float [animation-delay:-3s]">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <CheckCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Seen by 18 of 24</p>
            <p className="text-xs text-gray-500 mt-0.5">Delivered to everyone you picked</p>
          </div>
        </div>
        <div className="mt-3"><Avatars letters={['A', 'J', 'N', 'R', 'S', 'T']} /></div>
      </div>
    </div>
  );
}

function PhotoMock() {
  return (
    <div className="mt-6 rounded-2xl border border-gray-200 bg-surface p-4" aria-hidden="true">
      <p className="text-sm text-gray-700">This week: a new job, a very long lunch, and the first rain.</p>
      <div className="mt-3 grid grid-cols-4 gap-2 h-24">
        {[3, 1, 4, 2].map((tone) => <PhotoTile key={tone} tone={tone} />)}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
        <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" />Close friends · 12 people</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-ink text-paper px-3 py-1 font-medium">Send</span>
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
