import { useEffect, useState } from 'react';
import ProximityShell, { usePageMeta } from '@/components/proximity/ProximityShell';
import { getCities, takeBootData } from '@/proximity/api';
import { ABOUT, aboutHtml } from '@/proximity/render';

// /proximity/about: sources, checks and who writes Proximity. Same markup as the
// server-rendered page in api/proximity.js.
export default function ProximityAbout() {
  const [cities, setCities] = useState(() => takeBootData('/proximity/about')?.cities || []);
  usePageMeta(`${ABOUT.title} – Proximity by Waldo`, ABOUT.description);

  useEffect(() => {
    if (!cities.length) getCities().then((c) => setCities(c.filter((x) => x.latest))).catch(() => {});
  }, [cities.length]);

  return (
    <ProximityShell>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-20" dangerouslySetInnerHTML={{ __html: aboutHtml(cities) }} />
    </ProximityShell>
  );
}
