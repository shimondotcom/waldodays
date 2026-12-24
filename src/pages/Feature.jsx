import { Fragment, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Github } from 'lucide-react';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/marketing/SiteHeader';
import { FaqList, FeatureCard, SectionTitle, SignUpBand, SignUpButton } from '@/components/marketing/parts';
import { DaysPhone, ProfilePhone, RepoCard, SharedAndPrivate, SignatureEmail, SyncedProfiles } from '@/components/marketing/illustrations';
import { HOME_FEATURES, featureTitle } from '@/content/features';
import { LICENSE_NAME, LICENSOR, OPEN_SOURCE_POINTS, REPO_URL, SELF_HOSTING_GUIDE_URL } from '@/content/selfHost';
import { cn } from '@/lib/utils';
import { PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';

const ART = {
  signature: SignatureEmail,
  sync: SyncedProfiles,
  profile: ProfilePhone,
  days: DaysPhone,
  privacy: SharedAndPrivate,
  repo: RepoCard,
};

const COMPARE = [
  ['What people see', 'Your exact spot, live', 'The city you’re in'],
  ['Who it’s for', 'Family and close friends', 'Coworkers, clients, friends, anyone'],
  ['What they need', 'The same app and an account', 'An email inbox or a link'],
  ['When you land', 'Nothing, unless they look', 'A short email to the people you pick'],
];

// One page per feature, all from src/content/features.js.
export default function Feature({ feature }) {
  const Art = ART[feature.art];
  const points = feature.openSource ? OPEN_SOURCE_POINTS.map((p) => [p.title, null, p.body]) : feature.points;
  const others = HOME_FEATURES.filter((f) => f !== feature).slice(0, 3);

  useEffect(() => {
    document.title = featureTitle(feature);
    window.scrollTo(0, 0);
    return () => { document.title = 'Waldo'; };
  }, [feature]);

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="overflow-hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-20 md:pb-24 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-14 lg:gap-16 items-center">
            <div>
              <p className="text-sm font-medium text-brand">{feature.name}</p>
              <h1 className="font-display text-5xl sm:text-6xl leading-[1.04] mt-3 text-ink text-balance">
                {feature.title[0]} <em className="inline-block text-gray-500">{feature.title[1]}</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">{feature.intro}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                {feature.openSource ? (
                  <>
                    <ExternalButton href={REPO_URL} icon={Github} dark>View on GitHub</ExternalButton>
                    <ExternalButton href={SELF_HOSTING_GUIDE_URL} icon={BookOpen}>Self-hosting guide</ExternalButton>
                  </>
                ) : (
                  <SignUpButton>{feature.plus ? 'Count my days' : undefined}</SignUpButton>
                )}
              </div>
              {feature.plus && (
                <p className="mt-5 text-sm text-gray-500">
                  Part of <Link to="/pricing" className="underline underline-offset-4 hover:text-ink">Waldo Plus</Link>:
                  ${PRICES.year} a year or ${PRICES.month} a month{TRIAL_DAYS > 0 && `, free for the first ${TRIAL_DAYS} days`}.
                </p>
              )}
            </div>
            <Art />
          </div>
        </section>

        {feature.steps && (
          <section className="border-t border-gray-200 bg-surface/60">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
              <SectionTitle>How it works</SectionTitle>
              <ol className="mt-10 grid md:grid-cols-3 gap-8 md:gap-10">
                {feature.steps.map(([title, body], i) => (
                  <li key={title}>
                    <span className="font-display text-4xl leading-none text-brand">{i + 1}</span>
                    <h3 className="mt-3 text-lg font-semibold text-ink">{title}</h3>
                    <p className="mt-1.5 text-gray-600 leading-relaxed">{body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {feature.compare && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-4">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-surface grid grid-cols-3 text-sm">
              <div className="px-3 sm:px-5 py-3 bg-gray-50" />
              <div className="px-3 sm:px-5 py-3 bg-gray-50 font-semibold text-gray-500">Live location sharing</div>
              <div className="px-3 sm:px-5 py-3 bg-brand/[0.06] font-semibold text-ink">Waldo</div>
              {COMPARE.map(([label, them, us]) => (
                <Fragment key={label}>
                  <div className="px-3 sm:px-5 py-3.5 border-t border-gray-100 font-medium text-ink">{label}</div>
                  <div className="px-3 sm:px-5 py-3.5 border-t border-gray-100 text-gray-600">{them}</div>
                  <div className="px-3 sm:px-5 py-3.5 border-t border-gray-100 bg-brand/[0.03] text-ink">{us}</div>
                </Fragment>
              ))}
            </div>
          </section>
        )}

        {points && (
          <section className={cn('max-w-6xl mx-auto px-4 sm:px-6', feature.steps ? 'py-20' : 'pb-20')}>
            <div className={cn('grid gap-4', points.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3')}>
              {points.map(([title, tag, body]) => (
                <div key={title} className="rounded-2xl border border-gray-200 bg-surface p-6">
                  <h3 className="flex items-center justify-between gap-3 font-semibold text-ink">
                    {title}
                    {tag && <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">{tag}</span>}
                  </h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
            {feature.openSource && (
              <p className="mt-6 text-sm text-gray-500">Licensed under the {LICENSE_NAME}, copyright {LICENSOR}.</p>
            )}
          </section>
        )}

        <section className="border-t border-gray-200">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20">
            <SectionTitle>Questions</SectionTitle>
            <div className="mt-6"><FaqList items={feature.faq} /></div>
            {feature.art === 'privacy' && (
              <p className="mt-6 text-sm text-gray-500">
                The full version is in the <a href="/privacy" className="underline underline-offset-4 hover:text-ink">Privacy Policy</a>.
              </p>
            )}
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <SectionTitle>Also in Waldo</SectionTitle>
          <div className="mt-8 grid md:grid-cols-3 gap-4">
            {others.map((f) => <FeatureCard key={f.path} feature={f} />)}
          </div>
        </section>

        <SignUpBand />
      </main>

      <SiteFooter />
    </div>
  );
}

function ExternalButton({ href, icon: Icon, dark, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-2 h-12 px-6 rounded-full font-medium transition-colors',
        dark ? 'bg-ink text-paper hover:bg-ink/85' : 'border border-gray-300 bg-surface text-ink hover:border-gray-400',
      )}
    >
      <Icon className="w-4 h-4" /> {children}
    </a>
  );
}
