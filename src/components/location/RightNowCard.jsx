import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin } from 'lucide-react';
import { connectionsWithStatusQuery } from '@/lib/connectionsQuery';

// The top of the Location page: the city people see right now, and where they
// see it. Same choice as currentPlace() on the server (signature, profile):
// today's confirmed stay, else the most recent past one. Calendar trips still
// waiting for review don't count.
function currentPlace(locations) {
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const confirmed = (locations || []).filter((e) => !e.needs_review && e.start_date);
  const current = confirmed
    .filter((e) => e.start_date <= today && (!e.end_date || e.end_date >= today))
    .sort((a, b) => (b.start_date > a.start_date ? 1 : -1))[0];
  const last = confirmed
    .filter((e) => e.end_date && e.end_date < today)
    .sort((a, b) => (b.end_date > a.end_date ? 1 : -1))[0];
  return { place: current || last || null, isCurrent: !!current };
}

export default function RightNowCard({ locations, isLoading }) {
  const { data: connections } = useQuery(connectionsWithStatusQuery);
  if (isLoading) return null;

  const { place, isCurrent } = currentPlace(locations);
  const peopleCount = connections?.length ?? 0;
  const where = place ? [place.city, place.country].filter(Boolean).join(', ') : null;

  const linkClass = 'font-medium text-ink underline decoration-gray-300 underline-offset-2 hover:decoration-ink transition-colors';
  const signatureLink = <Link to="/Share" className={linkClass}>signature and profile link</Link>;
  const peopleLink = (
    <Link to="/Connections" className={linkClass}>
      {peopleCount === 1 ? '1 person' : `${peopleCount} people`}
    </Link>
  );

  return (
    <section className="rounded-2xl border border-gray-200 bg-surface px-4 py-3.5 md:px-5 md:py-4">
      <div className="flex items-start gap-3">
        <MapPin className="mt-1 w-5 h-5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-snug text-gray-500">
            {place ? (
              <>
                {isCurrent ? 'People see you in' : 'People last saw you in'}{' '}
                <span className="font-semibold text-ink">{where}</span>
              </>
            ) : (
              <span className="font-semibold text-ink">Where are you?</span>
            )}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            {place ? (
              <>
                Shown in your {signatureLink}
                {peopleCount > 0
                  ? <> and emailed to {peopleLink} when you land somewhere new</>
                  : <>. <Link to="/Connections" className={linkClass}>Add people</Link> to email them when you land somewhere new</>}
                . City only, never your exact location.
              </>
            ) : (
              <>Post where you are below, or connect Google Calendar, and your {signatureLink} stays up to date.</>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
