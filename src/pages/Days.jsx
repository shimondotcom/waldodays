import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/lib/AuthContext';
import { myLocationsQuery } from '@/lib/locationsQuery';
import { daysSummary, flagOf, placeCounts } from '@/lib/daysSummary';
import { addDays } from '@/lib/dayAssignments';
import { cn } from '@/lib/utils';
import { canUse } from '@/lib/billing';
import ResidencyRules from '@/components/residency/ResidencyRules';
import DaysByYear from '@/components/residency/DaysByYear';
import ExportRecord from '@/components/residency/ExportRecord';
import AutoLogRow from '@/components/location/AutoLogRow';
import PlusUpsell from '@/components/billing/PlusUpsell';

const nice = (d) => format(parseISO(d), 'MMM d');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function SectionTitle({ children }) {
  return <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">{children}</h2>;
}

// The main screen, as in the iPhone app's Days tab: where you are today, days
// per country (or US state) for a period you pick, and the rules you follow.
// Trips are added and edited in the Trips tab.
export default function Days() {
  const { user } = useAuth();
  const { data: locations = [], isLoading } = useQuery(myLocationsQuery);
  const data = useMemo(() => daysSummary(locations), [locations]);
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
              {isLoading ? '…' : data.here ? data.here.city : locations.length ? 'Not logged' : 'No trips yet'}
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
          <PlaceCounts data={data} loading={isLoading} />

          <ResidencyRules locations={locations} />

          <ExportRecord locations={locations} user={user} />
        </>
      ) : (
        <PlusUpsell title="Every day, every country">
          See how many days you've spent in each country and US state this year, and where you stand on the
          tax and visa rules you follow. Part of Waldo Plus.
        </PlusUpsell>
      )}

    </div>
  );
}

function PlaceCounts({ data, loading }) {
  const [view, setView] = useState('global');
  const [period, setPeriod] = useState('year');
  const { today, year, firstYear, days } = data;

  // Rolling windows first, then each year, newest first (this year up to today).
  const periods = [
    { id: '183', label: 'Last 183 days', start: addDays(today, -182), end: today },
    { id: '365', label: 'Last 365 days', start: addDays(today, -364), end: today },
    { id: 'year', label: String(year), start: `${year}-01-01`, end: today },
  ];
  for (let y = year - 1; y >= firstYear; y--) periods.push({ id: String(y), label: String(y), start: `${y}-01-01`, end: `${y}-12-31` });
  const p = periods.find((x) => x.id === period) || periods[0];

  const { rows, assumedDays } = useMemo(() => placeCounts(days, p.start, p.end, view), [days, p.start, p.end, view]);
  const maxDays = Math.max(1, ...rows.filter((r) => r.code !== 'NONE').map((r) => r.days));
  const showFlag = (code) => (code === 'NONE' ? '❔' : view === 'global' ? flagOf(code) : code === 'OUT' ? '🌍' : '🇺🇸');
  const muted = (code) => code === 'OUT' || code === 'NONE';

  return (
    <section>
      <div className="flex items-center justify-between px-1 mb-2">
        <SectionTitle>{view === 'us' ? 'US states' : 'Days per country'}</SectionTitle>
        <div className="inline-flex rounded-full bg-gray-100 p-0.5 text-xs font-medium -mt-2">
          {[['global', 'Countries'], ['us', 'US states']].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className={cn('px-3 py-1 rounded-full transition-colors', view === id ? 'bg-surface text-ink shadow-sm' : 'text-gray-500 hover:text-ink')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <DaysByYear data={data} view={view} selected={p.id} onSelect={setPeriod} />
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 [scrollbar-width:none]">
        {periods.map((x) => (
          <button
            key={x.id}
            onClick={() => setPeriod(x.id)}
            aria-pressed={p.id === x.id}
            className={cn(
              'shrink-0 text-xs px-3 py-1.5 rounded-full font-medium transition-colors',
              p.id === x.id ? 'bg-brand text-white' : 'bg-surface border border-gray-200 text-gray-600 hover:bg-gray-50',
            )}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="mt-1 bg-surface rounded-2xl border border-gray-200 divide-y divide-gray-100">
        {rows.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-500">{loading ? 'Loading…' : 'No days logged in this period.'}</p>
        ) : rows.map((row) => (
          <div key={row.code} className="flex items-center gap-3 px-5 py-3">
            <span className="text-2xl leading-none" aria-hidden>{showFlag(row.code)}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className={cn('truncate', muted(row.code) ? 'text-gray-500' : 'text-ink')}>{row.name}</span>
                <span className="font-semibold text-ink tabular-nums">{row.days}<span className="font-normal text-gray-400"> days</span></span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-gray-100 overflow-hidden">
                <div className={cn('h-full rounded-full', muted(row.code) ? 'bg-gray-300' : 'bg-brand')} style={{ width: `${Math.min(1, row.days / maxDays) * 100}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>
      {assumedDays > 0 && (
        <p className="px-1 mt-2 text-xs text-gray-400">
          Includes {plural(assumedDays, 'day')} in short gaps (a week or less) with nothing logged, counted where you last were.
        </p>
      )}
    </section>
  );
}
