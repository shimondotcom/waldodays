import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { CalendarClock, Link2, Lock, Mail, MapPin } from 'lucide-react';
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
      {/* The city on the left, where people see it on the right; stacked on a
          phone, with the notes lined up under the city's name. */}
      <div className="px-5 py-5 md:px-6 md:py-6 grid gap-5 md:grid-cols-2 md:gap-6 md:items-center">
        <div className="flex items-center gap-4">
          <span className="w-14 shrink-0 text-center text-5xl leading-none" aria-hidden>{flagOf(code)}</span>
          <div className="min-w-0">
            <p className="text-sm text-gray-500">
              {isLoading ? 'People see you in' : !place ? 'No trips yet' : isCurrent ? 'People see you in' : 'People last saw you in'}
            </p>
            <p className="font-display text-3xl leading-tight text-ink break-words">
              {isLoading ? '…' : place ? place.city : 'Where are you?'}
            </p>
            {!isLoading && place && (
              <p className="text-sm text-gray-500">
                {place.country}{since && ` · since ${nice(since)}`}
              </p>
            )}
          </div>
        </div>
        {!isLoading && (
          <ul className="space-y-2.5 text-sm text-gray-500 border-t border-gray-100 pt-5 md:border-t-0 md:pt-0 md:border-l md:pl-6">
            {waiting && (
              <Note icon={CalendarClock}>Your calendar has you in <span className="font-medium text-ink">{waiting.city}</span> today. Confirm it in {locationLink} and people will see it.</Note>
            )}
            {place ? (
              <>
                <Note icon={Link2}>Shown in your {signatureLink}</Note>
                <Note icon={Mail}>
                  {peopleCount > 0
                    ? <>Emailed to <Link to="/Connections" className={linkClass}>{peopleCount === 1 ? '1 person' : `${peopleCount} people`}</Link> when you land somewhere new</>
                    : <><Link to="/Connections" className={linkClass}>Add people</Link> to email them when you land somewhere new</>}
                </Note>
                <Note icon={Lock}>City only, never your exact location</Note>
              </>
            ) : (
              <>
                <Note icon={MapPin}>Post where you are in {locationLink}, or connect Google Calendar there</Note>
                <Note icon={Link2}>Your {signatureLink} then stays up to date</Note>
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
