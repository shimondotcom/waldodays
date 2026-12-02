import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import ProximityShell, { usePageMeta } from '@/components/proximity/ProximityShell';
import SubscribeBox from '@/components/proximity/SubscribeBox';
import CitySearch from '@/components/proximity/CitySearch';
import { getCities, getGuide, takeBootData } from '@/proximity/api';
import { answersHtml, guideFooterHtml, guideHeroHtml, guideItemsHtml, shortAnswerHtml, waldoPitchHtml } from '@/proximity/render';
import { cityPlace, guideTitle, metaDescription } from '../../../supabase/functions/_shared/proximityShared.js';

const STEPS = [
  'Reading local guides and culture pages',
  'Going through venue calendars and listings',
  'Checking what people are posting about',
  'Confirming dates and links',
  'Writing it up',
];

// /proximity/:slug and /proximity/:slug/:issue. Same layout as cityPage() in api/proximity.js.
export default function ProximityCity() {
  const { slug, issue } = useParams();
  const path = `/proximity/${slug}${issue ? `/${issue}` : ''}`;
  const [state, setState] = useState(() => {
    const boot = takeBootData(path);
    return boot?.guide ? { key: path, data: boot.guide, cities: boot.cities } : { key: null, data: null, cities: null };
  });
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const data = state.key === path ? state.data : null;
  const status = data?.status;

  useEffect(() => {
    if (state.key === path) return undefined;
    let live = true;
    setError('');
    getGuide(slug, issue)
      .then((d) => live && setState((s) => ({ ...s, key: path, data: d })))
      .catch((e) => live && setError(e?.status === 404 ? 'notfound' : 'error'));
    return () => {
      live = false;
    };
  }, [path, slug, issue, state.key]);

  useEffect(() => {
    if (!state.cities) getCities().then((c) => setState((s) => ({ ...s, cities: c }))).catch(() => {});
  }, [state.cities]);

  // First issue being written: poll until it's there.
  useEffect(() => {
    if (status !== 'generating') return undefined;
    const poll = setInterval(() => {
      getGuide(slug, issue).then((d) => setState((s) => ({ ...s, key: path, data: d }))).catch(() => {});
    }, 6000);
    const tick = setInterval(() => setStep((n) => Math.min(n + 1, STEPS.length - 1)), 14000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [status, slug, issue, path]);

  const city = data?.city;
  const guide = data?.guide;
  usePageMeta(
    city ? (guide ? guideTitle(city, guide, { latest: !issue }) : `Things to do in ${city.name} this week – Proximity by Waldo`) : null,
    guide ? metaDescription(guide.intro) : null
  );

  if (error) {
    return (
      <ProximityShell>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center">
          <h1 className="font-display text-5xl text-ink">{error === 'notfound' ? "We don't cover that one yet" : 'That didn’t load'}</h1>
          <p className="mt-4 text-gray-600">{error === 'notfound' ? 'Type the city below and we’ll write its first guide.' : 'Please try again in a moment.'}</p>
          <div className="mt-8 flex justify-center"><CitySearch size="sm" /></div>
        </div>
      </ProximityShell>
    );
  }

  if (!data) {
    return (
      <ProximityShell>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>
      </ProximityShell>
    );
  }

  if (!guide) {
    const generating = status === 'generating';
    return (
      <ProximityShell>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{cityPlace(city)}</p>
          <h1 className="font-display text-5xl sm:text-6xl leading-[1.04] mt-4 text-ink">
            {generating ? <>Scouting {city.name}<span className="animate-pulse">…</span></> : `Proximity ${city.name} is on its way`}
          </h1>
          {generating ? (
            <>
              <p className="mt-5 text-lg text-gray-600 leading-relaxed">
                We're writing the first {city.name} guide right now. It takes a few minutes; this page updates by itself.
              </p>
              <ol className="mt-8 space-y-3">
                {STEPS.map((s, i) => (
                  <li key={s} className={`flex items-center gap-3 text-[15px] transition-colors ${i <= step ? 'text-ink' : 'text-gray-400'}`}>
                    {i < step ? <span className="w-2 h-2 rounded-full bg-brand" /> : i === step ? <Loader2 className="w-4 h-4 animate-spin text-brand -ml-1" /> : <span className="w-2 h-2 rounded-full bg-gray-300" />}
                    {s}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="mt-5 text-lg text-gray-600 leading-relaxed">
              The first issue lands Thursday morning. Subscribe and we'll send it as soon as it's ready.
            </p>
          )}
          <div className="mt-10">
            <SubscribeBox city={city} title="Don't want to wait around?" note={`Leave your email and we'll send the ${city.name} guide as soon as it's ready, then every Thursday.`} />
          </div>
        </div>
      </ProximityShell>
    );
  }

  return (
    <ProximityShell>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 md:pt-20">
        <nav className="text-sm text-gray-500 mb-8" aria-label="Breadcrumb">
          <Link to="/proximity" className="hover:text-ink">Proximity</Link> <span className="mx-1.5">/</span>{' '}
          <Link to={`/proximity/${city.slug}`} className="hover:text-ink">{city.name}</Link>
        </nav>
        <header dangerouslySetInnerHTML={{ __html: guideHeroHtml({ city, guide, latest: !issue }) }} />
        {!issue && <div dangerouslySetInnerHTML={{ __html: shortAnswerHtml(city, guide) }} />}
        {data.refreshing && <p className="mt-4 text-sm text-gray-500">A new issue is being written right now; refresh in a few minutes.</p>}
        <div className="mt-10"><SubscribeBox city={city} /></div>
        <div className="mt-16" dangerouslySetInnerHTML={{ __html: guideItemsHtml(guide) }} />
        {!issue && <div dangerouslySetInnerHTML={{ __html: answersHtml(city, guide) }} />}
      </article>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 mt-16" dangerouslySetInnerHTML={{ __html: waldoPitchHtml(city) }} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16" dangerouslySetInnerHTML={{ __html: guideFooterHtml({ city, guide, issues: data.issues, cities: state.cities || [] }) }} />
    </ProximityShell>
  );
}
