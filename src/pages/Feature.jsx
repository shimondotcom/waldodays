import { Fragment, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Github } from 'lucide-react';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/marketing/SiteHeader';
import { FaqList, FeatureCard, SectionTitle, SignUpBand, SignUpButton } from '@/components/marketing/parts';
import { DaysPhone, ProfilePhone, RepoCard, SharedAndPrivate, SignatureEmail, SyncedProfiles } from '@/components/marketing/illustrations';
import { HOME_FEATURES } from '@/content/features';
import { LICENSE_NAME, LICENSOR, OPEN_SOURCE_POINTS, REPO_URL, SELF_HOSTING_GUIDE_URL } from '@/content/selfHost';
import { cn } from '@/lib/utils';
import { PRICES, TRIAL_DAYS } from '../../supabase/functions/_shared/plans.js';
import { t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

const ART = {
  signature: SignatureEmail,
  sync: SyncedProfiles,
  profile: ProfilePhone,
  days: DaysPhone,
  privacy: SharedAndPrivate,
  repo: RepoCard,
};

const COMPARE = [
  [t('What people see'), t('Your exact spot, live'), t('The city you’re in')],
  [t('Who it’s for'), t('Family and close friends'), t('Coworkers, clients, friends, anyone')],
  [t('What they need'), t('The same app and an account'), t('An email inbox or a link')],
  [t('When you land'), t('Nothing, unless they look'), t('A short email to the people you pick')],
];

// One page per feature, all from src/content/features.js.
export default function Feature({ feature }) {
  const Art = ART[feature.art];
  const points = feature.openSource ? OPEN_SOURCE_POINTS.map((p) => [p.title, null, p.body]) : feature.points;
  const others = HOME_FEATURES.filter((f) => f !== feature).slice(0, 3);

  useEffect(() => {
    document.title = `${t(feature.name)} – Waldo`;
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
              <p className="text-sm font-medium text-brand">{t(feature.name)}</p>
              <h1 className="font-display text-5xl sm:text-6xl leading-[1.04] mt-3 text-ink text-balance">
                {t(feature.title[0])} <em className="inline-block text-gray-500">{t(feature.title[1])}</em>
              </h1>
              <p className="mt-6 text-lg text-gray-600 leading-relaxed max-w-xl">{t(feature.intro)}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                {feature.openSource ? (
                  <>
                    <ExternalButton href={REPO_URL} icon={Github} dark>{t('View on GitHub')}</ExternalButton>
                    <ExternalButton href={SELF_HOSTING_GUIDE_URL} icon={BookOpen}>{t('Self-hosting guide')}</ExternalButton>
                  </>
                ) : (
                  <SignUpButton>{feature.plus ? t('Count my days') : undefined}</SignUpButton>
                )}
              </div>
              {feature.plus && (
                <p className="mt-5 text-sm text-gray-500">
                  {tx(TRIAL_DAYS > 0
                    ? 'Part of <0>Waldo Plus</0>: ${year} a year or ${month} a month, free for the first {days} days.'
                    : 'Part of <0>Waldo Plus</0>: ${year} a year or ${month} a month.', { year: PRICES.year, month: PRICES.month, days: TRIAL_DAYS }, [<Link to="/pricing" className="underline underline-offset-4 hover:text-ink" />])}
                </p>
              )}
            </div>
            <Art />
          </div>
        </section>

        {feature.steps && (
          <section className="border-t border-gray-200 bg-surface/60">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
              <SectionTitle>{t('How it works')}</SectionTitle>
              <ol className="mt-10 grid md:grid-cols-3 gap-8 md:gap-10">
                {feature.steps.map(([title, body], i) => (
                  <li key={title}>
                    <span className="font-display text-4xl leading-none text-brand">{i + 1}</span>
                    <h3 className="mt-3 text-lg font-semibold text-ink">{t(title)}</h3>
                    <p className="mt-1.5 text-gray-600 leading-relaxed">{t(body)}</p>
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
              <div className="px-3 sm:px-5 py-3 bg-gray-50 font-semibold text-gray-500">{t('Live location sharing')}</div>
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
                    {t(title)}
                    {tag && <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">{t(tag)}</span>}
                  </h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{t(body)}</p>
                </div>
              ))}
            </div>
            {feature.openSource && (
              <p className="mt-6 text-sm text-gray-500">{t('Licensed under the {license}, copyright {owner}.', { license: LICENSE_NAME, owner: LICENSOR })}</p>
            )}
          </section>
        )}

        <section className="border-t border-gray-200">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20">
            <SectionTitle>{t('Questions')}</SectionTitle>
            <div className="mt-6"><FaqList items={feature.faq.map(([q, a]) => [t(q), t(a)])} /></div>
            {feature.art === 'privacy' && (
              <p className="mt-6 text-sm text-gray-500">
                {tx('The full version is in the <0>Privacy Policy</0>.', null, [<a href="/privacy" className="underline underline-offset-4 hover:text-ink" />])}
              </p>
            )}
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <SectionTitle>{t('Also in Waldo')}</SectionTitle>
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
