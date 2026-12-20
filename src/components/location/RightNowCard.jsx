import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MapPin } from 'lucide-react';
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

  return (
    <section className="rounded-3xl border border-gray-200 bg-surface p-5 md:p-6">
      <div className="flex items-start gap-4">
        <span className="inline-flex w-11 h-11 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
          <MapPin className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            {place ? (isCurrent ? 'People see you in' : 'People see you last in') : 'Where are you?'}
          </p>
          <p className="mt-1 font-display text-3xl md:text-4xl leading-tight text-ink truncate">
            {where || 'Add your city below'}
          </p>
          <p className="mt-2 text-sm text-gray-600">
            {place
              ? <>Your city only, never your exact location. It shows in your email signature and on your profile link{peopleCount > 0 ? <>, and {peopleCount === 1 ? 'the 1 person' : `the ${peopleCount} people`} in People get an email when you land somewhere new</> : ''}.</>
              : 'Post where you are, or connect Google Calendar, and your signature, profile and people stay up to date.'}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 md:pl-[3.75rem]">
        <Link to="/Share" className="group inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-gray-50 transition-colors">
          Signature and profile link <ArrowRight className="w-3.5 h-3.5 text-gray-400 transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link to="/Connections" className="group inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-gray-50 transition-colors">
          {peopleCount > 0 ? 'Who gets arrival emails' : 'Add people'} <ArrowRight className="w-3.5 h-3.5 text-gray-400 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}
