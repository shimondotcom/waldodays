import { useMemo, useState } from 'react';
import { placeCounts } from '@/lib/daysSummary';
import { cn } from '@/lib/utils';
import { t, tn } from '@/lib/i18n';

// One bar per year, stacked by country (or US state), so several years of
// where you were can be read at a glance. Tap a bar to see that year's days
// per country below it.

// Seven validated categorical hues (light / dark steps). Brand red is left out
// so a country never looks like the selected-year chip. Places past seven
// fold into "Other"; time outside the US (US states view) is grey too.
const SLOTS = [
  ['#257de0', '#338ced'], // blue
  ['#f47230', '#e76624'], // orange
  ['#00b894', '#00a888'], // aqua
  ['#f2a600', '#d28e05'], // yellow
  ['#ee7fac', '#e24d8b'], // magenta
  ['#008a17', '#0aac23'], // green
  ['#6a4ce2', '#9887ef'], // violet
];
const GREY = ['#a8a29e', '#57606a'];
const CSS = [
  ...SLOTS.map(([l, d], i) => `.dby-${i}{background:${l}}.dark .dby-${i}{background:${d}}`),
  `.dby-g{background:${GREY[0]}}.dark .dby-g{background:${GREY[1]}}`,
].join('');

const HEIGHT = 180; // px for a full 366-day year

export default function DaysByYear({ data, view, selected, onSelect }) {
  const { today, year, firstYear, days } = data;
  const [hover, setHover] = useState(null);

  const { years, legend } = useMemo(() => {
    const years = [];
    const totals = new Map();
    for (let y = firstYear; y <= year; y++) {
      const end = y === year ? today : `${y}-12-31`;
      const { rows } = placeCounts(days, `${y}-01-01`, end, view);
      const placed = rows.filter((r) => r.code !== 'NONE');
      const unlogged = rows.find((r) => r.code === 'NONE')?.days || 0;
      years.push({ y, rows: placed, unlogged, total: placed.reduce((s, r) => s + r.days, 0) });
      for (const r of placed) {
        if (r.code === 'OUT') continue;
        const sum = totals.get(r.code) || { code: r.code, name: r.name, days: 0 };
        sum.days += r.days;
        totals.set(r.code, sum);
      }
    }
    // Colour follows the place, ranked by days over all years, so a country
    // keeps its colour in every bar.
    const ranked = [...totals.values()].sort((a, b) => b.days - a.days);
    const slotOf = new Map(ranked.slice(0, SLOTS.length).map((r, i) => [r.code, i]));
    const legend = ranked.slice(0, SLOTS.length).map((r) => ({ key: r.code, name: r.name, cls: `dby-${slotOf.get(r.code)}` }));
    const hasOther = ranked.length > SLOTS.length;
    const hasOut = years.some((x) => x.rows.some((r) => r.code === 'OUT'));
    if (hasOther) legend.push({ key: 'OTHER', name: view === 'us' ? t('Other states') : t('Other countries'), cls: 'dby-g' });
    else if (hasOut) legend.push({ key: 'OUT', name: t('Outside the US'), cls: 'dby-g' });

    // Stack each year: biggest slot first at the bottom, grey on top.
    for (const yr of years) {
      const segs = new Map();
      for (const r of yr.rows) {
        const slot = slotOf.get(r.code);
        const key = slot === undefined ? 'GREY' : r.code;
        const s = segs.get(key) || { key, name: slot === undefined ? (r.code === 'OUT' ? t('Outside the US') : t('Other')) : r.name, cls: slot === undefined ? 'dby-g' : `dby-${slot}`, order: slot ?? 99, days: 0 };
        s.days += r.days;
        segs.set(key, s);
      }
      yr.segs = [...segs.values()].sort((a, b) => a.order - b.order);
    }
    return { years, legend };
  }, [days, firstYear, year, today, view]);

  if (!years.some((x) => x.total > 0)) return null;
  const idOf = (y) => (y === year ? 'year' : String(y));
  const caption = hover
    ? tn(hover.days, '{year}: {name}, {n} day', '{year}: {name}, {n} days', { year: hover.y, name: hover.name })
    : t('Tap a year to see its days per country.');

  return (
    <div className="mb-4 bg-surface rounded-2xl border border-gray-200 px-5 pt-4 pb-3">
      <style>{CSS}</style>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-4 text-xs text-gray-600">
        {legend.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5">
            <span className={cn('inline-block w-2.5 h-2.5 rounded-sm', l.cls)} aria-hidden />
            {l.name}
          </li>
        ))}
      </ul>

      <div className="flex items-end gap-2 sm:gap-3" style={{ height: HEIGHT + 20 }} onMouseLeave={() => setHover(null)}>
        {years.map((yr) => {
          const active = selected === idOf(yr.y);
          return (
            <button
              key={yr.y}
              type="button"
              onClick={() => onSelect(idOf(yr.y))}
              aria-pressed={active}
              aria-label={`${yr.y}: ${yr.segs.map((s) => `${s.name} ${tn(s.days, '{n} day', '{n} days')}`).join(', ')}${yr.unlogged ? `, ${t('Not logged')} ${tn(yr.unlogged, '{n} day', '{n} days')}` : ''}`}
              className="flex-1 min-w-0 max-w-[56px] min-[1100px]:max-w-[80px] h-full flex flex-col justify-end items-stretch group"
            >
              <span className="text-[10px] tabular-nums text-gray-500 text-center mb-1">{yr.total || ''}</span>
              <span className={cn('flex flex-col-reverse gap-[2px] rounded-t transition-opacity', selected && !active && 'opacity-50 group-hover:opacity-80')}>
                {yr.segs.map((s, i) => (
                  <span
                    key={s.key}
                    className={cn('block w-full', s.cls, i === yr.segs.length - 1 && 'rounded-t')}
                    style={{ height: Math.max(2, (s.days / 366) * HEIGHT) }}
                    onMouseEnter={() => setHover({ y: yr.y, name: s.name, days: s.days })}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2 sm:gap-3 border-t border-gray-200 pt-1">
        {years.map((yr) => (
          <span key={yr.y} className={cn('flex-1 min-w-0 max-w-[56px] min-[1100px]:max-w-[80px] text-center text-[11px] tabular-nums', selected === idOf(yr.y) ? 'text-ink font-semibold' : 'text-gray-500')}>
            {yr.y}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-400 min-h-[1rem]">{caption}</p>
    </div>
  );
}
