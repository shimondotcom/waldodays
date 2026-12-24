import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Github, MapPin, Smartphone } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/marketing/SiteHeader';
import { FaqList, FeatureCard, SectionTitle, SignUpBand, SignUpButton } from '@/components/marketing/parts';
import { ProfilePhone } from '@/components/marketing/illustrations';
import { HOME_FEATURES } from '@/content/features';
import { PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';

// Kept short on purpose: what Waldo is, the four things it does, privacy and a
// few questions. The detail lives on the feature pages (src/content/features.js).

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

const FAQ = [
  ['Can people see exactly where I am?', 'No. Waldo only ever shares the city and country, never your street, your building or a live dot on a map. Waldo doesn’t keep a precise location to share.'],
  ['How does Waldo know where I am?', 'Your Google Calendar adds flights, hotel stays and trips, and you check new ones before they’re shared. You can also type your city in by hand. The iPhone app, coming soon, will notice when you land.'],
  ['Where can Waldo keep my city up to date?', 'In your email signature, your Waldo profile link, your Slack status, your GitHub profile and, with Waldo Plus, your X profile. You turn on only the ones you want.'],
  ['Who gets an email when I arrive?', 'Only the people you choose. They get one short email, like “Miguel is now in Lisbon”, and can unsubscribe with one click. They don’t need the app or an account.'],
  ['What does it cost?', `Sharing your city is free. Waldo Plus adds day counting and X for $${PRICES.year} a year or $${PRICES.month} a month${TRIAL_DAYS > 0 ? `, free for the first ${TRIAL_DAYS} days` : ''}.`],
];

export default function Home() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [holdForAuth] = useState(hasStoredSession);

  useEffect(() => {
    document.title = 'Waldo – let people know which city you’re in, never your exact location.';
    return () => { document.title = 'Waldo'; };
  }, []);

  useEffect(() => {
    if (!isLoadingAuth && isAuthenticated) navigate('/Location', { replace: true });
  }, [isLoadingAuth, isAuthenticated, navigate]);

  if (holdForAuth && (isLoadingAuth || isAuthenticated)) {
    return <div className="min-h-screen bg-paper" />;
  }

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_70%_40%,black_20%,transparent_70%)] pointer-events-none" aria-hidden="true" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-28 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-14 lg:gap-10 items-center">
            <div className="animate-fade-up">
              <div className="flex flex-wrap items-center gap-2">
                <Link to="/what-people-see" className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-surface/70 px-3 py-1 text-xs font-medium text-gray-600 hover:border-gray-300 transition-colors">
                  <MapPin className="w-3.5 h-3.5 text-brand" />
                  Your city, never your exact location
                </Link>
                <Link to="/open-source" className="group inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper hover:bg-ink/85 transition-colors">
                  <Github className="w-3.5 h-3.5" />
                  100% open source
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <h1 className="font-display text-[3.1rem] leading-[1.02] sm:text-6xl lg:text-[4.1rem] mt-6 text-ink">
                Let people know where you are.
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">
                Waldo shows the city you&rsquo;re in, in the places people already look: your email signature,
                Slack, GitHub and X. When you land somewhere new, it emails the people you choose.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                <SignUpButton />
                <AppStoreSoon />
              </div>
              <p className="mt-5 text-sm text-gray-500">
                Free to share your city. Updates itself from your Google Calendar.
              </p>
            </div>

            <ProfilePhone />
          </div>
        </section>

        {/* What it does */}
        <section id="features" className="scroll-mt-16 border-t border-gray-200 bg-surface/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 md:py-24">
            <SectionTitle>Set it up once. <em>It changes when you do.</em></SectionTitle>
            <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {HOME_FEATURES.map((f) => <FeatureCard key={f.path} feature={f} />)}
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section className="border-t border-gray-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 md:py-24 grid md:grid-cols-2 gap-6 md:gap-14 md:items-end">
            <SectionTitle>Your city, <em>not your blue dot.</em></SectionTitle>
            <div>
              <p className="text-lg text-gray-600 leading-relaxed">
                Coworkers, clients and friends see which city you&rsquo;re in and nothing more. Your trips, your
                calendar and your exact location stay with you.
              </p>
              <Link to="/what-people-see" className="group mt-4 inline-flex items-center gap-1.5 font-medium text-brand">
                What people see
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 border-t border-gray-200">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 md:py-24">
            <SectionTitle>Questions</SectionTitle>
            <div className="mt-6"><FaqList items={FAQ} /></div>
          </div>
        </section>

        <SignUpBand />
      </main>

      <SiteFooter />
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
