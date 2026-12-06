import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BedDouble, CalendarDays, Check, CheckCheck, Code2, Eye, Globe, Images, Link2, Mail, MapPin, Menu, Plane,
  Reply, Sparkles, Users, X,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import NewsletterSignup from '@/components/proximity/NewsletterSignup';
import { cn } from '@/lib/utils';
import { BILLING_ENABLED, FREE_CONNECTION_LIMIT, MAX_CONNECTIONS, PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';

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
  { href: '#travel', label: 'Travel' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/proximity', label: 'City guides' },
];

export default function Home() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [holdForAuth] = useState(hasStoredSession);
  const city = useRotatingCity();

  useEffect(() => {
    document.title = 'Waldo – share your week with everyone you know. No algorithm.';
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
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-28 grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-14 md:gap-10 items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-60 animate-ping-slow" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                </span>
                No feed. No algorithm.
              </span>
              <h1 className="font-display text-[3.25rem] leading-[1.02] sm:text-6xl md:text-[4.25rem] mt-6 text-ink">
                Share your week.<br />
                <em className="text-gray-500">Everyone actually gets&nbsp;it.</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Post a few photos and a line or two. Waldo emails them to every person on your list, not
                the slice a feed decides to show. Nothing for them to install, replies come straight to
                you, and you can see who&rsquo;s seen it.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <Link
                  to={SIGN_UP}
                  className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
                >
                  Start sharing
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center h-12 px-7 rounded-full border border-gray-300 text-gray-800 font-medium hover:bg-surface transition-colors"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-5 text-sm text-gray-500">{BILLING_ENABLED ? 'Free to start.' : 'Free while in beta.'} Like a blog or a newsletter, for the people in your life.</p>
            </div>

            <PhotoUpdateVisual />
          </div>
        </section>

        {/* Principles strip */}
        <section className="border-y border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm text-gray-700">
            {[
              [Images, 'Photos and a few lines'],
              [Users, 'Every person you pick gets it'],
              [Mail, 'Straight to their inbox'],
              [CheckCheck, "See who's seen it"],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-brand shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* The problem */}
        <section id="why" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 pt-24 md:pt-32">
          <div className="grid grid-cols-1 md:grid-cols-[1.1fr_1fr] gap-12 md:gap-16 items-center">
            <SectionHeading eyebrow="Why Waldo" title={<>1,200 followers. <em>200 saw your story.</em></>}>
              Feeds decide who sees what you post, and most of the people you&rsquo;d want to tell never
              do. Waldo isn&rsquo;t a feed. It&rsquo;s a list: the people you add, each getting your
              update in their inbox, the way blogs and newsletters used to work.
            </SectionHeading>
            <ReachMock />
          </div>
          <div className="mt-14 grid md:grid-cols-3 gap-4">
            {[
              { who: 'Stories and feeds', what: 'Whoever the algorithm picks', when: 'Gone in 24 hours', us: false },
              { who: 'Group chats', what: 'Only the people in that chat', when: 'Buried by the next 300 messages', us: false },
              { who: 'Waldo', what: 'Every person on your list', when: 'In their inbox, and kept in your journal', us: true },
            ].map((c) => (
              <div key={c.who} className={cn('rounded-2xl border p-6', c.us ? 'border-brand/40 bg-brand/[0.05]' : 'border-gray-200 bg-surface')}>
                <p className={cn('text-xs font-semibold uppercase tracking-wider', c.us ? 'text-brand' : 'text-gray-500')}>{c.who}</p>
                <p className="mt-3 text-lg font-semibold text-ink">{c.what}</p>
                <p className="mt-1 text-gray-600">{c.when}</p>
                {c.us && <p className="mt-4 flex items-center gap-1.5 text-sm text-brand"><Check className="w-4 h-4" />And they can reply straight to you</p>}
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <SectionHeading eyebrow="How it works" title={<>Post once. <em>Everyone hears.</em></>}>
            No followers to grow and no feed to keep up with. Just the people you know, and what happened this week.
          </SectionHeading>
          <ol className="mt-16 grid md:grid-cols-3 gap-10 md:gap-8">
            {[
              {
                n: '01',
                title: 'Add your people',
                body: 'Import them from Google Contacts or add anyone by email: friends, family, the old colleagues you keep meaning to write to. They don\'t need an account or an app.',
              },
              {
                n: '02',
                title: 'Post your week',
                body: 'Up to 10 photos and a few lines, from your phone or your computer. Send it to everyone, or pick a few people for this one.',
              },
              {
                n: '03',
                title: 'Everyone gets it',
                body: 'Each person gets an email from your name with the photos right in it. Nothing ranks it or hides it. Replies come straight to you, and you can see who\'s opened it.',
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

        {/* Your weeks */}
        <section id="journal" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32 grid grid-cols-1 md:grid-cols-2 gap-14 items-center">
            <SectionHeading eyebrow="And for you" title={<>A photo journal of your year, <em>one week at a time.</em></>}>
              Every update you send is kept in order, with who got it and who&rsquo;s seen it. Week by week
              it adds up to a record of what actually happened, without you ever sitting down to write one.
            </SectionHeading>
            <WeeksMock />
          </div>
        </section>

        {/* Travel */}
        <section id="travel" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1.05fr] gap-14 md:gap-10 items-center">
            <div>
              <SectionHeading eyebrow="When you travel" title={<>Land in <CityWord index={city} />. <em>Your friends there already know.</em></>}>
                Connect Google Calendar and Waldo works out where you&rsquo;ll be from your flights, hotels and
                meetings. On the day you arrive somewhere new, the people you choose get a short email with the
                city and the dates. No posting, no GPS.
              </SectionHeading>
              <ul className="mt-8 space-y-3 text-gray-700">
                {[
                  [Plane, 'Flights, hotel stays and "Trip to…" events. Works with TripIt too.'],
                  [MapPin, 'The city and the dates, never your meetings or your GPS.'],
                  [Eye, 'Share every trip automatically, or approve each one first.'],
                ].map(([Icon, label]) => (
                  <li key={label} className="flex gap-3"><Icon className="w-5 h-5 text-brand shrink-0 mt-0.5" />{label}</li>
                ))}
              </ul>
            </div>
            <HeroVisual index={city} />
          </div>
        </section>

        {/* Friends in town */}
        <section id="friends" className="scroll-mt-20 bg-surface border-y border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-32 grid grid-cols-1 md:grid-cols-2 gap-14 items-center">
            <SectionHeading eyebrow="Friends in town" title={<>The coffee that <em>almost didn&rsquo;t happen.</em></>}>
              When you're headed somewhere a friend lives, Waldo lets you know. When two of you end up in
              the same city, you find out while you're still there, not on the flight home.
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
            <SectionHeading eyebrow="Features" title={<>Quiet by design. <em>Useful when it counts.</em></>}>
              Everything else in Waldo, for when you want more than the email.
            </SectionHeading>

            <div className="mt-16 grid grid-cols-1 md:grid-cols-6 gap-4 md:gap-5">
              <FeatureCard
                className="md:col-span-4"
                icon={Globe}
                title="Days in every country"
                body="Every stay from your calendar is counted by city, country and US state, for the last 183 days, the last 365 or any year. Handy at visa and tax time."
              >
                <CalendarMock />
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
                className="md:col-span-3"
                icon={Link2}
                title="A public profile"
                body="One link anyone can open to see where you are now and subscribe for updates."
              >
                <div className="mt-6 rounded-xl border border-gray-200 bg-surface px-3 py-2.5 font-mono text-xs text-gray-600 truncate">
                  waldo.community/u/<span className="text-brand">yourname</span>
                </div>
              </FeatureCard>

              <FeatureCard
                className="md:col-span-3"
                icon={Code2}
                title="Embed on your site"
                body="Paste a short snippet into your site to show the city you're in now."
              >
                <div className="mt-6 rounded-xl bg-stone-900 px-3 py-2.5 font-mono text-xs text-stone-300 truncate">
                  <span className="text-[#ff8a95]">&lt;script</span> src=&quot;waldo.community/embed…&quot;<span className="text-[#ff8a95]">&gt;</span>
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
                Not a feed. <em>Not a tracker.</em>
              </h2>
              <p className="mt-6 text-lg text-stone-400 leading-relaxed max-w-md">
                Feeds decide who sees your posts, and location apps watch your phone all day. Waldo does
                neither. Your updates go to the people you picked, and from your calendar it keeps only the
                city and the dates, never what your meetings are or who they're with.
              </p>
              <Link to="/privacy" className="inline-flex items-center gap-2 mt-8 text-sm font-medium text-stone-200 hover:text-white underline underline-offset-4 decoration-stone-600">
                Read the privacy policy <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="rounded-3xl border border-stone-800 bg-stone-900/60 overflow-hidden">
              <div className="grid grid-cols-2 text-xs font-semibold uppercase tracking-wider">
                <div className="px-4 sm:px-5 py-4 text-stone-500 border-b border-stone-800">Feeds &amp; trackers</div>
                <div className="px-4 sm:px-5 py-4 text-[#ff6b78] border-b border-l border-stone-800">Waldo</div>
              </div>
              {[
                ['An algorithm picks who sees it', 'Every person you pick gets it'],
                ['Gone in 24 hours', 'Kept in your journal'],
                ['Live GPS, all the time', 'The city and the dates, never GPS'],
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
              ['Will everyone really see my update?', 'Everyone you send it to gets it in their inbox. Waldo doesn\'t rank, filter or hide anything, and there\'s no feed for it to get lost in. Whether they open it is up to them: the delivery report shows who has, and if an address bounces or marks it as spam, Waldo tells you.'],
              ['How do I post an update?', 'Open the Post tab on your phone or computer, add up to 10 photos and a few lines, and send it to everyone or pick a few people. Each person gets an email from your name with the photos in it, and their reply comes straight to you.'],
              ['Do I have to connect my calendar?', 'No. Sign up with Google and you can post updates straight away. Connecting Google Calendar is optional: tick the box when you sign up, or connect it later from your journal, and Waldo starts telling your people when you land somewhere new.'],
              ['How does Waldo know where I am?', 'From your Google Calendar: flights (including the ones Gmail adds), hotel stays, "Trip to…" events, and the address of each meeting you go to. A meeting in Haifa puts you in Haifa that day; a hotel or a second day of meetings there makes it an overnight stay. Video calls and invites you never answered are ignored. It never uses your phone\'s location.'],
              ['Who hears about my trips, and when?', 'Only the people you add, and only when Waldo can tell you\'re sleeping somewhere: a flight or a hotel there, a trip of more than a day, meetings abroad on more than one day, or an evening meeting and the next morning\'s in the same city. They get one short email on the day you arrive, with the city and the dates. Days at home and day trips are logged for you but never emailed. Turn automatic sharing off and every trip waits for your OK.'],
              ['Do my friends need the app?', 'No. They get an email and can reply to it, which goes straight to you. They can unsubscribe with one click. If they join Waldo too, you\'ll each know when you\'re in the same city.'],
              ['Can people see my meetings?', 'No. Waldo reads your events only to work out the city. Titles, addresses and attendees are never stored and never shown to anyone. Your people see a city and dates, nothing else.'],
              ['What if it gets something wrong?', 'Edit or delete any stay in your journal. Anything you change or delete stays that way: Waldo will not overwrite it, and days you logged yourself are never touched.'],
              ['Can I see how many days I spent somewhere?', 'Yes. Your journal counts days by city, country and US state, for the last 183 days, the last 365 and each calendar year. It\'s a record, not tax or legal advice: check decisions that matter with an accountant or lawyer.'],
              ['What does it cost?', !BILLING_ENABLED
                ? `Waldo is free while it's in beta, with everything included. After the beta, photo updates, calendar sync and arrival emails to up to ${FREE_CONNECTION_LIMIT} people stay free. Waldo Plus ($${PRICES.year} a year or $${PRICES.month} a month) adds days per country and US state for visas and tax, up to ${MAX_CONNECTIONS} people and the delivery report.`
                : `Photo updates, calendar sync and arrival emails to up to ${FREE_CONNECTION_LIMIT} people are free. Waldo Plus ($${PRICES.year} a year or $${PRICES.month} a month${TRIAL_DAYS > 0 ? `, free for the first ${TRIAL_DAYS} days` : ''}) adds days per country and US state for visas and tax, up to ${MAX_CONNECTIONS} people and the delivery report.`],
              ['Can I get my data out?', 'Yes. Export your whole travel history as CSV from your journal, or delete your account and everything with it, your updates included.'],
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
                Show your people what your week looked like.
              </h2>
              <p className="mt-5 text-lg text-white/85 max-w-md mx-auto">
                Post your first update in a minute. Every person on your list gets it.
              </p>
              <Link
                to={SIGN_UP}
                className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
              >
                Get started <ArrowRight className="w-4 h-4" />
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

// The hero headline and picture cycle through a few cities together.
const HERO_CITIES = [
  {
    city: 'London', dates: 'Dec 12–16', days: 9,
    flight: ['06:40', 'Flight to London (BA 166)'],
    meeting: ['15:00', 'Coffee · Redchurch St, Shoreditch'],
    hotel: ['18:00', 'Stay at The Hoxton, Shoreditch'],
    friend: 'Sam', reply: "No way, I'm in London that week too. Dinner Friday?",
  },
  {
    city: 'Lisbon', dates: 'Mar 3–9', days: 21,
    flight: ['08:15', 'Flight to Lisbon (TP 238)'],
    meeting: ['14:30', 'Lunch · Rua Garrett, Chiado'],
    hotel: ['19:00', 'Stay at Memmo Alfama'],
    friend: 'Ana', reply: 'Come over for dinner on Thursday! I’ll cook.',
  },
  {
    city: 'New York', dates: 'Apr 14–18', days: 32,
    flight: ['10:05', 'Flight to New York (UA 91)'],
    meeting: ['16:00', 'Meeting · 5th Ave, Flatiron'],
    hotel: ['20:00', 'Stay at Ace Hotel New York'],
    friend: 'Jonah', reply: 'Coffee near Union Square on Tuesday?',
  },
  {
    city: 'Tel Aviv', dates: 'May 2–8', days: 14,
    flight: ['07:30', 'Flight to Tel Aviv (LY 8)'],
    meeting: ['13:00', 'Meeting · Rothschild Blvd'],
    hotel: ['18:30', 'Stay at The Norman'],
    friend: 'Noa', reply: 'Beach on Saturday morning? 🌊',
  },
];

function useRotatingCity() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % HERO_CITIES.length), 3800);
    return () => clearInterval(t);
  }, []);
  return index;
}

function CityWord({ index }) {
  const { city } = HERO_CITIES[index];
  return <em key={city} className="!text-brand whitespace-nowrap inline-block animate-fade-up">{city}</em>;
}

function HeroVisual({ index }) {
  const c = HERO_CITIES[index];
  return (
    <div className="relative animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      {/* 1. Your calendar */}
      <div key={`cal-${c.city}`} className="relative w-[92%] sm:w-[86%] rounded-[1.75rem] border border-gray-200 bg-surface shadow-[0_30px_80px_-30px_rgba(28,25,23,0.35)] overflow-hidden animate-fade-up">
        <div className="px-5 pt-4 pb-3 border-b border-gray-100">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500"><CalendarDays className="w-3 h-3" />Your calendar · {c.dates.split('–')[0]}</p>
        </div>
        <div className="px-5 py-4 space-y-2.5">
          {[[Plane, c.flight, 'border-sky-400'], [Users, c.meeting, 'border-amber-400'], [BedDouble, c.hotel, 'border-emerald-400']].map(([Icon, [time, title], border]) => (
            <div key={title} className={cn('flex items-center gap-3 rounded-lg bg-paper border-l-[3px] px-3 py-2', border)}>
              <span className="text-[11px] tabular-nums text-gray-500 w-9 shrink-0">{time}</span>
              <Icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span className="text-sm text-ink truncate">{title}</span>
            </div>
          ))}
        </div>
        <div className="px-5 py-3 bg-brand/[0.06] border-t border-brand/15 flex items-center gap-2 text-sm">
          <MapPin className="w-4 h-4 text-brand shrink-0" />
          <span className="text-ink">Waldo: you'll be in <b>{c.city}</b>, {c.dates}</span>
        </div>
      </div>

      {/* 2. The email your friend gets */}
      <div key={`mail-${c.city}`} className="relative mt-3 ml-auto w-[88%] sm:w-[78%] rounded-2xl border border-gray-200 bg-surface shadow-xl p-4 animate-fade-up [animation-delay:250ms]">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 shrink-0 rounded-full bg-brand text-white text-xs font-semibold flex items-center justify-center">M</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-ink truncate">Maya via Waldo</p>
              <p className="text-[11px] text-gray-400 shrink-0">To: {c.friend}</p>
            </div>
            <p className="text-sm text-ink truncate">Maya is in {c.city} ✈️</p>
            <p className="text-xs text-gray-500 truncate">{c.dates} · Reply and it goes straight to Maya</p>
          </div>
        </div>
      </div>

      {/* 3. The reply */}
      <div key={`reply-${c.city}`} className="relative -mt-3 ml-4 sm:ml-8 w-[80%] sm:w-[70%] rounded-2xl rounded-bl-md bg-ink text-paper shadow-xl px-4 py-3 animate-fade-up [animation-delay:500ms]">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><Reply className="w-3 h-3" />{c.friend} replied</p>
        <p className="mt-1 text-sm leading-snug">{c.reply}</p>
      </div>

      {/* Your record, on the side */}
      <div className="hidden sm:block absolute -top-5 -right-3 rounded-2xl bg-surface/95 backdrop-blur border border-gray-200 shadow-lg px-4 py-3 animate-float">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">This year</p>
        <p className="mt-0.5 font-display text-2xl leading-none text-ink">{c.days}<span className="text-xs font-sans text-gray-500 ml-1">days in {c.city}</span></p>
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

// Stand-in "photos": painted scenes in CSS, so the page ships no stock images.
const SCENES = {
  sunset: 'linear-gradient(180deg,#f59e72 0%,#fbc78d 42%,#fde2b4 52%,#4c8fb3 53%,#2f6a8c 75%,#1f4b66 100%)',
  hike: 'radial-gradient(circle at 72% 26%,#fff6d8 0 9%,transparent 10%),linear-gradient(180deg,#a7d3e6 0%,#d6ecf3 40%,#7aa35a 41%,#4f7a3a 70%,#365c29 100%)',
  market: 'radial-gradient(circle at 22% 68%,#e76f51 0 13%,transparent 14%),radial-gradient(circle at 50% 74%,#f4a261 0 12%,transparent 13%),radial-gradient(circle at 78% 66%,#e9c46a 0 13%,transparent 14%),radial-gradient(circle at 36% 40%,#2a9d8f 0 11%,transparent 12%),radial-gradient(circle at 66% 38%,#8ab17d 0 10%,transparent 11%),linear-gradient(180deg,#f3e3c7,#e2c9a0)',
  home: 'linear-gradient(90deg,transparent 0 30%,rgba(255,255,255,.55) 30% 62%,transparent 62%),linear-gradient(180deg,#e8d5b5 0 18%,#bfd9ea 18% 58%,#c9a27e 58% 100%)',
  city: 'linear-gradient(180deg,#26324a 0%,#3d4b6b 45%,transparent 45%),repeating-linear-gradient(90deg,#1b2233 0 14%,#2b3550 14% 22%,#11172a 22% 33%),#1b2233',
  dinner: 'radial-gradient(circle at 50% 55%,#fff 0 20%,#e9e4dc 21% 24%,transparent 25%),radial-gradient(circle at 50% 55%,#c0563a 0 12%,transparent 13%),linear-gradient(135deg,#7a4b33,#4a2d1f)',
};

function PhotoTile({ scene, label, className }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg', className)} style={{ background: SCENES[scene] }}>
      {label && (
        <span className="absolute left-1.5 bottom-1.5 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">{label}</span>
      )}
    </div>
  );
}

function PhotoUpdateVisual() {
  return (
    <div className="relative pt-16 animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      {/* The email everyone gets */}
      <div className="relative w-[94%] sm:w-[88%] rounded-[1.75rem] border border-gray-200 bg-surface shadow-[0_30px_80px_-30px_rgba(28,25,23,0.35)] overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-gray-100 flex items-center gap-3">
          <span className="w-9 h-9 shrink-0 rounded-full bg-brand text-white text-sm font-semibold flex items-center justify-center">M</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-ink truncate">Maya via Waldo</p>
              <p className="text-[11px] text-gray-400 shrink-0">Sun 7:12 PM</p>
            </div>
            <p className="text-sm text-ink truncate">Maya&rsquo;s week: a swim, a hike and finally the new place</p>
          </div>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-3 grid-rows-2 gap-1.5 h-48 sm:h-56">
            <PhotoTile scene="sunset" label="Sat · Ocean swim" className="col-span-2 row-span-2" />
            <PhotoTile scene="hike" />
            <PhotoTile scene="home" label="+3" />
          </div>
          <p className="mt-3 text-sm text-gray-700 leading-relaxed">
            Keys to the new apartment on Monday, boxes everywhere by Wednesday. Took Saturday off to swim. Housewarming soon, you&rsquo;re all invited.
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-600">
            <Reply className="w-3 h-3" />Reply to Maya
          </div>
        </div>
      </div>

      {/* Who got it */}
      <div className="absolute top-0 right-0 sm:-right-3 w-52 rounded-2xl bg-surface/95 backdrop-blur border border-gray-200 shadow-lg px-4 py-3 animate-float">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Sent to 184 people</p>
        <div className="mt-2 h-1.5 rounded-full bg-gray-100 overflow-hidden flex">
          <span className="h-full bg-brand" style={{ width: '77%' }} />
          <span className="h-full bg-brand/30" style={{ width: '23%' }} />
        </div>
        <p className="mt-2 text-xs text-gray-600"><b className="text-ink">184</b> delivered · <b className="text-ink">141</b> seen</p>
      </div>

      {/* A reply */}
      <div className="relative -mt-5 ml-auto w-[80%] sm:w-[68%] rounded-2xl rounded-br-md bg-ink text-paper shadow-xl px-4 py-3 animate-fade-up [animation-delay:450ms]">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><Reply className="w-3 h-3" />Noa replied</p>
        <p className="mt-1 text-sm leading-snug">The new place looks amazing!! Count me in for the housewarming 🎉</p>
      </div>
    </div>
  );
}

function ReachMock() {
  const rows = [
    { label: 'A story on a feed', sub: '1,200 followers', reached: 200, of: 1200, us: false },
    { label: 'An update on Waldo', sub: '184 people on your list', reached: 184, of: 184, us: true },
  ];
  return (
    <div className="rounded-3xl border border-gray-200 bg-surface p-6 md:p-7 space-y-6" aria-hidden="true">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="flex items-baseline justify-between gap-3">
            <p className={cn('text-sm font-semibold', r.us ? 'text-brand' : 'text-ink')}>{r.label}</p>
            <p className="text-xs text-gray-500">{r.sub}</p>
          </div>
          <div className="mt-2 h-3 rounded-full bg-gray-100 overflow-hidden">
            <div className={cn('h-full rounded-full', r.us ? 'bg-brand' : 'bg-gray-400')} style={{ width: `${(r.reached / r.of) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-gray-600">
            <span className="font-display text-2xl text-ink">{r.reached.toLocaleString('en-US')}</span> {r.us ? 'got it in their inbox' : 'saw it'}
          </p>
        </div>
      ))}
      <p className="text-xs text-gray-500 border-t border-gray-100 pt-4">The feed decides who sees a story. On Waldo, the list does.</p>
    </div>
  );
}

function WeeksMock() {
  const weeks = [
    { week: 'This week', title: 'A swim, a hike and the new place', scenes: ['sunset', 'hike', 'home'], seen: 141, sent: 184 },
    { week: 'Nov 24', title: 'Thanksgiving at my parents’', scenes: ['dinner', 'market'], seen: 52, sent: 61, place: 'Boston' },
    { week: 'Nov 10', title: 'Three days in Lisbon', scenes: ['city', 'market', 'sunset'], seen: 167, sent: 184, place: 'Lisbon' },
  ];
  return (
    <div className="rounded-3xl border border-gray-200 bg-paper p-4 sm:p-5 space-y-3" aria-hidden="true">
      {weeks.map((w, i) => (
        <div key={w.week} className={cn('rounded-2xl border border-gray-200 bg-surface p-3 sm:p-4', i === 0 && 'border-brand/40')}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
              {w.week}{w.place && <> · <MapPin className="inline w-3 h-3 -mt-0.5" /> {w.place}</>}
            </p>
            <span className="rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[10px] font-medium text-green-700">{w.seen} of {w.sent} seen</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-ink">{w.title}</p>
          <div className="mt-2.5 flex gap-1.5">
            {w.scenes.map((sc, j) => <PhotoTile key={j} scene={sc} className="w-14 h-14 sm:w-16 sm:h-16" />)}
          </div>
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
