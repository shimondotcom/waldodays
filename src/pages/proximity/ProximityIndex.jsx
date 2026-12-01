import { useEffect, useState } from 'react';
import ProximityShell, { usePageMeta } from '@/components/proximity/ProximityShell';
import CitySearch from '@/components/proximity/CitySearch';
import NewsletterSignup from '@/components/proximity/NewsletterSignup';
import { getCities, takeBootData } from '@/proximity/api';
import { cityGridHtml, indexHeroHtml, indexHowHtml, subscribeIntroHtml } from '@/proximity/render';

const TITLE = 'Proximity – things to do in your city this week, by Waldo';
const DESCRIPTION = 'A weekly, AI-curated guide to the coolest things to do in your city: events, openings, nightlife and more for New York, LA, Miami, Tel Aviv, London, Munich and beyond.';

// /proximity. Same layout as indexPage() in api/proximity.js.
export default function ProximityIndex() {
  const [cities, setCities] = useState(() => takeBootData('/proximity')?.cities || null);
  usePageMeta(TITLE, DESCRIPTION);

  useEffect(() => {
    if (!cities) getCities().then(setCities).catch(() => setCities([]));
  }, [cities]);

  return (
    <ProximityShell>
      <section className="relative">
        <div className="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_30%_30%,black_15%,transparent_65%)] pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 md:pt-24 md:pb-24">
          <div className="max-w-3xl" dangerouslySetInnerHTML={{ __html: indexHeroHtml() }} />
          <div className="mt-10"><CitySearch autoFocus /></div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400 mb-5">This week in</h2>
        {cities ? (
          <div dangerouslySetInnerHTML={{ __html: cityGridHtml(cities) }} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-48 rounded-2xl border border-gray-200 bg-surface animate-pulse" />)}
          </div>
        )}
      </section>

      <section id="subscribe" className="scroll-mt-8 max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <div className="rounded-3xl border border-gray-200 bg-surface p-6 sm:p-10">
          <div dangerouslySetInnerHTML={{ __html: subscribeIntroHtml() }} />
          <div className="mt-7"><NewsletterSignup /></div>
        </div>
      </section>

      <section className="border-t border-gray-200 bg-surface/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16" dangerouslySetInnerHTML={{ __html: indexHowHtml() }} />
      </section>
    </ProximityShell>
  );
}
