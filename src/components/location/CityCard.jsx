import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { parseISO } from 'date-fns';
import { CalendarClock, Link2, Lock, Mail, MapPin } from 'lucide-react';
import { connectionsWithStatusQuery } from '@/lib/connectionsQuery';
import { cityCard, flagOf } from '@/lib/daysSummary';
import AutoLogRow from '@/components/location/AutoLogRow';
import { formatDate, placeCountry, t, tn } from '@/lib/i18n';
import { rich, tx } from '@/lib/i18nRich';

const nice = (d) => formatDate(parseISO(d), 'day');

// The top of the Dashboard: the city people see right now, since when you've
// been in that country, and where people see it. The one place Waldo shows
// your current city.
export default function CityCard({ locations, data, isLoading }) {
  const { data: connections } = useQuery(connectionsWithStatusQuery);
  const { place, isCurrent, code, since, waiting } = cityCard(locations, data);
  const peopleCount = connections?.length ?? 0;

  const linkClass = 'font-medium text-ink underline decoration-gray-300 underline-offset-2 hover:decoration-ink transition-colors';
  const signatureLink = <Link to="/Share" className={linkClass}>{t('signature and profile link')}</Link>;
  const locationLink = <Link to="/Location" className={linkClass}>{t('Location')}</Link>;

  return (
    <section className="bg-surface rounded-2xl border border-gray-200 overflow-hidden">
      {/* The city on the left, where people see it on the right; stacked on a
          phone, with the notes lined up under the city's name. */}
      <div className="px-5 py-5 md:px-6 md:py-6 grid gap-5 md:grid-cols-2 md:gap-6 md:items-center">
        <div className="flex items-center gap-4">
          <span className="w-14 shrink-0 text-center text-5xl leading-none" aria-hidden>{flagOf(code)}</span>
          <div className="min-w-0">
            <p className="text-sm text-gray-500">
              {isLoading ? t('People see you in') : !place ? t('No trips yet') : isCurrent ? t('People see you in') : t('People last saw you in')}
            </p>
            <p className="font-display text-3xl leading-tight text-ink break-words">
              {isLoading ? '…' : place ? place.city : t('Where are you?')}
            </p>
            {!isLoading && place && (
              <p className="text-sm text-gray-500">
                {placeCountry(place)}{since && ` · ${t('since {date}', { date: nice(since) })}`}
              </p>
            )}
          </div>
        </div>
        {!isLoading && (
          <ul className="space-y-2.5 text-sm text-gray-500 border-t border-gray-100 pt-5 md:border-t-0 md:pt-0 md:border-s md:ps-6">
            {waiting && (
              <Note icon={CalendarClock}>{tx('Your calendar has you in <0>{city}</0> today. Confirm it in <1/> and people will see it.', { city: waiting.city }, [<span className="font-medium text-ink" />, locationLink])}</Note>
            )}
            {place ? (
              <>
                <Note icon={Link2}>{tx('Shown in your <0/>', null, [signatureLink])}</Note>
                <Note icon={Mail}>
                  {peopleCount > 0
                    ? rich(tn(peopleCount, 'Emailed to <0>{n} person</0> when you land somewhere new', 'Emailed to <0>{n} people</0> when you land somewhere new'), [<Link to="/Connections" className={linkClass} />])
                    : <>{tx('<0>Add people</0> to email them when you land somewhere new', null, [<Link to="/Connections" className={linkClass} />])}</>}
                </Note>
                <Note icon={Lock}>{t('City only, never your exact location')}</Note>
              </>
            ) : (
              <>
                <Note icon={MapPin}>{tx('Post where you are in <0/>, or connect Google Calendar there', null, [locationLink])}</Note>
                <Note icon={Link2}>{tx('Your <0/> then stays up to date', null, [signatureLink])}</Note>
              </>
            )}
          </ul>
        )}
      </div>
      <AutoLogRow />
    </section>
  );
}

// On a phone the icon sits in a column as wide as the flag above it.
function Note({ icon: Icon, children }) {
  return (
    <li className="flex gap-4 md:gap-3">
      <span className="flex w-14 shrink-0 justify-center md:w-auto" aria-hidden><Icon className="mt-0.5 w-4 h-4 text-gray-400" /></span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
