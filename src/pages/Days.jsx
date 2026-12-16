import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { CalendarDays, ChevronRight, List } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { myLocationsQuery } from '@/lib/locationsQuery';
import { daysSummary, flagOf } from '@/lib/daysSummary';
import { canUse } from '@/lib/billing';
import ResidencyRules from '@/components/residency/ResidencyRules';
import AutoLogRow from '@/components/location/AutoLogRow';
import PlusUpsell from '@/components/billing/PlusUpsell';

const nice = (d) => format(parseISO(d), 'MMM d');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function SectionTitle({ children }) {
  return <h2 className="px-1 mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">{children}</h2>;
}

// The main screen, as in the iPhone app's Days tab: where you are today, days
// per country this year, the rules you follow, and links to the calendar and
// your trips. Trips are added and edited on the Trips page.
export default function Days() {
  const { user } = useAuth();
  const { data: locations = [], isLoading } = useQuery(myLocationsQuery);
  const data = useMemo(() => daysSummary(locations), [locations]);
  const maxDays = data.countries[0]?.days || 1;
  const stats = canUse(user, 'residency_stats');

  return (
    <div className="max-w-2xl mx-auto space-y-7">
      <div className="px-1">
        <h1 className="font-display text-4xl text-ink">Days</h1>
        <p className="text-sm text-gray-500 mt-1">{format(parseISO(data.today), 'EEEE, MMM d, yyyy')}</p>
      </div>

      <section className="bg-surface rounded-2xl border border-gray-200 overflow-hidden">
        <div className="flex items-center gap-4 px-5 py-5">
          <span className="text-5xl leading-none" aria-hidden>{flagOf(data.here?.code)}</span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500">Today</p>
            <p className="font-display text-3xl text-ink truncate">
              {isLoading ? '…' : data.here ? data.here.city : 'No trips yet'}
            </p>
            {!isLoading && (
              <p className="text-sm text-gray-500 truncate">
                {data.here
                  ? `${data.here.country}${data.here.since && data.here.since !== data.today ? ` · since ${nice(data.here.since)}` : ''}`
                  : <>Add where you've been in <Link to="/Location" className="text-brand hover:underline">Trips</Link>.</>}
              </p>
            )}
          </div>
        </div>
        <AutoLogRow />
      </section>

      {stats ? (
        <>
          <section>
            <SectionTitle>This year</SectionTitle>
            <div className="bg-surface rounded-2xl border border-gray-200 divide-y divide-gray-100">
              {data.countries.length === 0 ? (
                <p className="px-5 py-4 text-sm text-gray-500">{isLoading ? 'Loading…' : 'No days logged this year yet.'}</p>
              ) : data.countries.map((row) => (
                <div key={row.code} className="flex items-center gap-3 px-5 py-3">
                  <span className="text-2xl leading-none" aria-hidden>{flagOf(row.code)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-ink truncate">{row.name}</span>
                      <span className="font-semibold text-ink tabular-nums">{row.days}<span className="font-normal text-gray-400"> days</span></span>
                    </div>
                    <div className="mt-1.5 h-1 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(row.days / maxDays) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {data.assumedDays > 0 && (
              <p className="px-1 mt-2 text-xs text-gray-400">
                Includes {plural(data.assumedDays, 'day')} with nothing logged, counted where you last were.
              </p>
            )}
          </section>

          <ResidencyRules locations={locations} />
        </>
      ) : (
        <PlusUpsell title="Every day, every country">
          See how many days you've spent in each country and US state this year, and where you stand on the
          tax and visa rules you follow. Part of Waldo Plus.
        </PlusUpsell>
      )}

      <nav className="bg-surface rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden" aria-label="More">
        <Link to="/Calendar" className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors">
          <CalendarDays className="w-5 h-5 text-brand" />
          <span className="flex-1 text-ink">Calendar</span>
          <ChevronRight className="w-4 h-4 text-gray-300" />
        </Link>
        <Link to="/Location" className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors">
          <List className="w-5 h-5 text-brand" />
          <span className="flex-1 text-ink">Trips</span>
          <ChevronRight className="w-4 h-4 text-gray-300" />
        </Link>
      </nav>
    </div>
  );
}
