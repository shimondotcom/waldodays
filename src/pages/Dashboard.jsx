import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { myLocationsQuery } from '@/lib/locationsQuery';
import { daysSummary, flagOf, placeCounts } from '@/lib/daysSummary';
import { addDays } from '@/lib/dayAssignments';
import { cn } from '@/lib/utils';
import { PAGE_WIDTH } from '@/lib/pageWidth';
import { canUse } from '@/lib/billing';
import ResidencyRules from '@/components/residency/ResidencyRules';
import DaysByYear from '@/components/residency/DaysByYear';
import ExportRecord from '@/components/residency/ExportRecord';
import CityCard from '@/components/location/CityCard';
import PlusUpsell from '@/components/billing/PlusUpsell';
import { t, tn } from '@/lib/i18n';
import { rich } from '@/lib/i18nRich';

function SectionTitle({ children }) {
  return <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">{children}</h2>;
}

// Called Days until Dec 2026. As in the iPhone app's Dashboard tab: the city
// people see you in, days per country (or US state) for a period you pick, and
// the rules you follow. Trips are added and edited on the Location page.
export default function Dashboard() {
  const { user } = useAuth();
  const { data: locations = [], isLoading } = useQuery(myLocationsQuery);
  const data = useMemo(() => daysSummary(locations), [locations]);
  const stats = canUse(user, 'residency_stats');

  return (
    <div className={cn(PAGE_WIDTH, 'space-y-7')}>
      <CityCard locations={locations} data={data} isLoading={isLoading} />

      {stats ? (
        // On a wide screen: the counts and the export on the left, your rules on
        // the right (across both rows).
        <div className="grid gap-7 items-start min-[1100px]:grid-cols-[minmax(0,1fr)_24rem] min-[1100px]:grid-rows-[auto_1fr] min-[1100px]:gap-6 2xl:grid-cols-[minmax(0,1fr)_27rem]">
          <PlaceCounts data={data} loading={isLoading} />
          <div className="min-w-0 empty:hidden min-[1100px]:col-start-2 min-[1100px]:row-start-1 min-[1100px]:row-span-2">
            <ResidencyRules locations={locations} />
          </div>
          <div className="min-w-0 empty:hidden min-[1100px]:col-start-1">
            <ExportRecord locations={locations} user={user} />
          </div>
        </div>
      ) : (
        <PlusUpsell title={t('Every day, every country')}>
          {t('See how many days you\'ve spent in each country and US state this year and where you stand on the tax and visa rules you follow, get an email before you hit a limit, and export a day-by-day record for your accountant. Part of Waldo Plus.')}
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
    { id: '183', label: t('Last 183 days'), start: addDays(today, -182), end: today },
    { id: '365', label: t('Last 365 days'), start: addDays(today, -364), end: today },
    { id: 'year', label: String(year), start: `${year}-01-01`, end: today },
  ];
  for (let y = year - 1; y >= firstYear; y--) periods.push({ id: String(y), label: String(y), start: `${y}-01-01`, end: `${y}-12-31` });
  const p = periods.find((x) => x.id === period) || periods[0];

  const { rows, assumedDays } = useMemo(() => placeCounts(days, p.start, p.end, view), [days, p.start, p.end, view]);
  const maxDays = Math.max(1, ...rows.filter((r) => r.code !== 'NONE').map((r) => r.days));
  const showFlag = (code) => (code === 'NONE' ? '❔' : view === 'global' ? flagOf(code) : code === 'OUT' ? '🌍' : '🇺🇸');
  const muted = (code) => code === 'OUT' || code === 'NONE';

  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between px-1 mb-2">
        <SectionTitle>{view === 'us' ? t('US states') : t('Days per country')}</SectionTitle>
        <div className="inline-flex rounded-full bg-gray-100 p-0.5 text-xs font-medium -mt-2">
          {[['global', t('Countries')], ['us', t('US states')]].map(([id, label]) => (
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
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible">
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
          <p className="px-5 py-4 text-sm text-gray-500">{loading ? t('Loading…') : t('No days logged in this period.')}</p>
        ) : rows.map((row) => (
          <div key={row.code} className="flex items-center gap-3 px-5 py-3">
            <span className="text-2xl leading-none" aria-hidden>{showFlag(row.code)}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className={cn('truncate', muted(row.code) ? 'text-gray-500' : 'text-ink')}>{row.name}</span>
                <span className="font-semibold text-ink tabular-nums">{rich(tn(row.days, '{n} <0>day</0>', '{n} <0>days</0>'), [<span className="font-normal text-gray-400" />])}</span>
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
          {tn(assumedDays, 'Includes {n} day in short gaps (a week or less) with nothing logged, counted where you last were.', 'Includes {n} days in short gaps (a week or less) with nothing logged, counted where you last were.')}
        </p>
      )}
    </section>
  );
}
