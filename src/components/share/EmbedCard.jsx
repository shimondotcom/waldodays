import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { canUse } from '@/lib/billing';
import { CARD, CopyButton, OpenArrow } from './parts';
import { t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

// For people with their own website: closed until asked for.
export default function EmbedCard({ user }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={CARD}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-2 px-5 py-4 text-start sm:px-6"
        >
          <Globe className="w-5 h-5 shrink-0 text-brand" />
          <span className="flex-1 font-semibold text-ink">{t('Show your city on your website')}</span>
          <OpenArrow open={open} />
        </button>
      </h2>
      {open && (
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          {canUse(user, 'embed') ? <EmbedSnippet profileId={user.profile_id} /> : (
            <p className="text-sm text-gray-500">
              {tx('A link with your current city that you paste into any web page. Part of Waldo Plus. <0>See Waldo Plus</0>', null, [<Link to="/pricing" className="font-medium text-brand hover:underline" />])}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function EmbedSnippet({ profileId }) {
  const apiUrl = 'https://waldodays.com/functions/getCurrentLocation';
  const profileUrl = `${window.location.origin}/u/${profileId}`; // embed always uses stable profile_id
  const { data: location, isLoading } = useQuery({
    queryKey: ['embedLocation', profileId],
    queryFn: async () => (await waldo.functions.invoke('getCurrentLocation', { profile_id: profileId })).data,
  });

  const snippet = `<a id="waldo-location" href="${profileUrl}" target="_blank">📍 Loading...</a>

<script>
  fetch('${apiUrl}', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile_id: '${profileId}' })
  })
  .then(r => r.json())
  .then(data => {
    const link = document.getElementById('waldo-location');
    if (data.city) {
      link.textContent = '📍 ' + data.city + ', ' + data.country;
      link.href = data.profile_url;
    }
  });
</script>`;

  return (
    <div className="grid gap-5 min-[1100px]:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <p className="text-sm text-gray-500">
          {t('Paste this code into any web page to show a link with your current city. It updates as you travel.')}
        </p>
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
          {isLoading ? (
            <span className="text-gray-400">{t('Loading…')}</span>
          ) : location?.city ? (
            <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline underline-offset-2">
              📍 {location.city}, {location.country}
            </a>
          ) : (
            <span className="text-gray-400">{t('No current location found')}</span>
          )}
        </div>
        <CopyButton variant="outline" size="sm" label={t('Copy code')} onCopy={() => navigator.clipboard.writeText(snippet)} />
      </div>
      <pre className="min-w-0 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs leading-relaxed text-gray-700">
        {snippet}
      </pre>
    </div>
  );
}
