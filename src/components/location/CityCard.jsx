import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { connectionsWithStatusQuery } from '@/lib/connectionsQuery';
import { cityCard, flagOf } from '@/lib/daysSummary';
import AutoLogRow from '@/components/location/AutoLogRow';

const nice = (d) => format(parseISO(d), 'MMM d');

// The top of the Dashboard: the city people see right now, since when you've
// been in that country, and where people see it. The one place Waldo shows
// your current city.
export default function CityCard({ locations, data, isLoading }) {
  const { data: connections } = useQuery(connectionsWithStatusQuery);
  const { place, isCurrent, code, since, waiting } = cityCard(locations, data);
  const peopleCount = connections?.length ?? 0;

  const linkClass = 'font-medium text-ink underline decoration-gray-300 underline-offset-2 hover:decoration-ink transition-colors';
  const signatureLink = <Link to="/Share" className={linkClass}>signature and profile link</Link>;
  const locationLink = <Link to="/Location" className={linkClass}>Location</Link>;

  return (
    <section className="bg-surface rounded-2xl border border-gray-200 overflow-hidden">
      <div className="flex items-center gap-4 px-5 pt-5 pb-4">
        <span className="text-5xl leading-none" aria-hidden>{flagOf(code)}</span>
        <div className="min-w-0">
          <p className="text-sm text-gray-500">
            {isLoading ? 'People see you in' : !place ? 'No trips yet' : isCurrent ? 'People see you in' : 'People last saw you in'}
          </p>
          <p className="font-display text-3xl text-ink truncate">
            {isLoading ? '…' : place ? place.city : 'Where are you?'}
          </p>
          {!isLoading && place && (
            <p className="text-sm text-gray-500 truncate">
              {place.country}{since && ` · since ${nice(since)}`}
            </p>
          )}
        </div>
      </div>
      {!isLoading && (
        <div className="border-t border-gray-100 px-5 py-3.5 space-y-1.5 text-sm text-gray-500">
          {waiting && (
            <p>Your calendar has you in <span className="font-medium text-ink">{waiting.city}</span> today. Confirm it in {locationLink} and people will see it.</p>
          )}
          <p>
            {place ? (
              <>
                Shown in your {signatureLink}
                {peopleCount > 0
                  ? <> and emailed to <Link to="/Connections" className={linkClass}>{peopleCount === 1 ? '1 person' : `${peopleCount} people`}</Link> when you land somewhere new</>
                  : <>. <Link to="/Connections" className={linkClass}>Add people</Link> to email them when you land somewhere new</>}
                . City only, never your exact location.
              </>
            ) : (
              <>Post where you are in {locationLink}, or connect Google Calendar there, and your {signatureLink} stays up to date.</>
            )}
          </p>
        </div>
      )}
      <AutoLogRow />
    </section>
  );
}
