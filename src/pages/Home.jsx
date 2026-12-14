import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, CheckCheck, Images, Lock, Mail, Menu, Newspaper, Plane, Reply, Users, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { cn } from '@/lib/utils';
import { BILLING_ENABLED, FREE_CONNECTION_LIMIT, PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';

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
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-28 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-14 lg:gap-10 items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-60 animate-ping-slow" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                </span>
                No algorithm. No ads.
              </span>
              <h1 className="font-display text-[3.25rem] leading-[1.02] sm:text-6xl lg:text-[4.25rem] mt-6 text-ink">
                Share your week.<br />
                <em className="text-gray-500">Everyone actually gets&nbsp;it.</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Post a few photos. Waldo emails them to everyone on your list.
                No algorithm, and no app for them to install.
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
              <p className="mt-5 text-sm text-gray-500">{BILLING_ENABLED ? 'Free to start.' : 'Free while in beta.'}</p>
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
              [CheckCheck, 'See it reached them'],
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
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-12 lg:gap-16 items-center">
            <SectionHeading eyebrow="Why Waldo" title={<>1,200 followers. <em>200 saw your story.</em></>}>
              Algorithms decide who sees what you post, and most of the people you&rsquo;d want to tell never
              do. Waldo doesn&rsquo;t rank anything. It&rsquo;s a list: the people you add, each getting your
              update in their inbox, the way blogs and newsletters used to work.
            </SectionHeading>
            <ReachMock />
          </div>
          <div className="mt-14 grid md:grid-cols-3 gap-4">
            {[
              { who: 'Stories and feeds', what: 'Whoever the algorithm picks', when: 'Gone in 24 hours', us: false },
              { who: 'Group chats', what: 'Only the people in that chat', when: 'Buried by the next 300 messages', us: false },
              { who: 'Waldo', what: 'Every person on your list', when: 'In their inbox, and kept in your Updates', us: true },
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
        <section id="how" className="scroll-mt-20 border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
            <SectionHeading eyebrow="How it works" title={<>Post once. <em>Everyone hears.</em></>} />
            <ol className="mt-14 grid md:grid-cols-3 gap-10 md:gap-8">
              {[
                { n: '01', title: 'Add your people', body: 'Import from Google Contacts or add anyone by email. They don\'t need an app.' },
                { n: '02', title: 'Post your week', body: 'A few photos and a line or two, from your phone or computer.' },
                { n: '03', title: 'Everyone gets it', body: 'It lands in their inbox from your name. Replies come straight to you.' },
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

        {/* Extras */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 md:py-28">
          <SectionHeading eyebrow="Also in Waldo" title={<>A little more, <em>when you want it.</em></>} />
          <div className="mt-14 grid md:grid-cols-3 gap-4">
            {[
              [Plane, 'Trips, shared for you', 'Connect Google Calendar and the people you choose hear when you land in a new city.'],
              [Newspaper, 'Everyone\'s updates, in one place', 'When your people use Waldo too, their photos and trips show up in Updates, newest first, next to everything you\'ve sent.'],
              [Lock, 'Private by design', 'No algorithm, no ads, no GPS. Export or delete everything any time.'],
            ].map(([Icon, title, body]) => (
              <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                <Icon className="w-5 h-5 text-brand" />
                <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 sm:px-6 pb-24 md:pb-28">
          <SectionHeading eyebrow="FAQ" title={<>Questions, <em>answered.</em></>} />
          <Accordion type="single" collapsible className="mt-10">
            {[
              ['Will everyone really see my update?', 'Everyone you send it to gets it in their inbox. Nothing ranks or hides it, and if an address bounces, Waldo tells you.'],
              ['Do my friends need the app?', 'No. They get an email, can reply to it, and can unsubscribe with one click. If they join Waldo too, your updates also show up in their Updates tab.'],
              ['Do I have to connect my calendar?', 'No, it\'s optional. Connect it if you want your people to hear when you land somewhere new. Waldo keeps only the city and dates, never your meetings.'],
              ['What does it cost?', !BILLING_ENABLED
                ? `Free while in beta. After that, updates to up to ${FREE_CONNECTION_LIMIT} people stay free, and Waldo Plus is $${PRICES.year} a year.`
                : `Free for up to ${FREE_CONNECTION_LIMIT} people. Waldo Plus is $${PRICES.year} a year or $${PRICES.month} a month${TRIAL_DAYS > 0 ? `, free for the first ${TRIAL_DAYS} days` : ''}.`],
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
                Show your people what your week looked like.
              </h2>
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

// ---------------------------------------------------------------------------
// Illustrations, built from markup so they follow the light/dark theme.
// ---------------------------------------------------------------------------

// Hero photos are from Unsplash (free to use under the Unsplash License),
// saved in public/images/hero.
function PhotoTile({ src, label, className }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-gray-200', className)}>
      <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" loading="eager" decoding="async" />
      {label && (
        <span className="absolute left-1.5 bottom-1.5 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">{label}</span>
      )}
    </div>
  );
}

function PhotoUpdateVisual() {
  return (
    <div className="relative w-full max-w-xl mx-auto lg:max-w-none pt-16 animate-fade-up [animation-delay:150ms]" aria-hidden="true">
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
            <PhotoTile src="/images/hero/swim.webp" label="Sat · Ocean swim" className="col-span-2 row-span-2" />
            <PhotoTile src="/images/hero/hike.webp" />
            <PhotoTile src="/images/hero/home.webp" label="+3" />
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
          <span className="h-full bg-brand" style={{ width: '100%' }} />
        </div>
        <p className="mt-2 text-xs text-gray-600"><b className="text-ink">184</b> of 184 delivered</p>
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
      <p className="text-xs text-gray-500 border-t border-gray-100 pt-4">An algorithm decides who sees a story. On Waldo, the list does.</p>
    </div>
  );
}
