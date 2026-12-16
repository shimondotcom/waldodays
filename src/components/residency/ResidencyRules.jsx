import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { assignDays, localToday } from '@/lib/dayAssignments';
import { RULES, evaluateRule, suggestRules } from '@/lib/residencyRules';

// Where you stand on each tax and visa rule you follow: days so far, days your
// planned trips add, and days left. Which rules show is kept in this browser
// (until it moves to the profile); the first time, they're picked from the
// countries in your trips.
const STORAGE_KEY = 'waldo.residencyRules';

const readChosen = () => {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(v) ? v.filter((id) => RULES.some((r) => r.id === id)) : null;
  } catch {
    return null;
  }
};

const nice = (d) => format(parseISO(d), 'MMM d, yyyy');

function RuleCard({ result }) {
  const { used, planned, limit, left, met, note, lastSafeDay, assumed, about, label, id } = result;
  const plannedPct = id === 'feie-330' ? 0 : Math.min(100 - Math.round((used / limit) * 100), Math.round((planned / limit) * 100));
  // FEIE is a target to reach; the others are lines to stay under.
  const good = id === 'feie-330' ? met : !met;
  const big = id === 'feie-330' ? `${used}` : `${used + planned}`;

  return (
    <div className="rounded-xl border border-gray-100 bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{label}</p>
          <p className="text-xs text-gray-500 mt-0.5" title={about}>{result.short}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-display text-3xl leading-none text-ink">{big}<span className="text-base text-gray-400"> / {limit}</span></p>
          {planned > 0 && id !== 'feie-330' && <p className="text-[11px] text-gray-400 mt-1">{used} so far + {planned} planned</p>}
        </div>
      </div>

      <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden flex">
        <div className={`h-full ${good ? 'bg-brand' : 'bg-red-500'}`} style={{ width: `${Math.round((used / limit) * 100)}%`, maxWidth: '100%' }} />
        {plannedPct > 0 && <div className={`h-full ${good ? 'bg-brand/40' : 'bg-red-300'}`} style={{ width: `${plannedPct}%` }} />}
      </div>

      <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs">
        <span className={good ? 'text-gray-600' : 'text-red-600 font-medium'}>{note}</span>
        {id === 'feie-330' && (
          <span className="text-gray-500">
            {left >= 0 ? `${left} US or travel days left in the last 12 months` : `${-left} US or travel days over in the last 12 months`}
          </span>
        )}
        {lastSafeDay && <span className="text-gray-500">Last safe day if you stay: {nice(lastSafeDay)}</span>}
      </div>
      {assumed > 0 && (
        <p className="mt-1 text-[11px] text-gray-400" title="Days with no trip logged count where you last were.">
          Includes {assumed} assumed {assumed === 1 ? 'day' : 'days'}. Check them in the calendar.
        </p>
      )}
    </div>
  );
}

export default function ResidencyRules({ locations }) {
  const today = localToday();
  const days = useMemo(
    () => assignDays(locations || [], today, { until: `${Number(today.slice(0, 4)) + 1}-12-31` }),
    [locations, today],
  );
  const [chosen, setChosen] = useState(readChosen);
  const [editing, setEditing] = useState(false);
  const ids = chosen ?? suggestRules(days);

  const results = useMemo(() => ids.map((id) => evaluateRule(id, days, today)), [ids, days, today]);

  const toggle = (id) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : RULES.map((r) => r.id).filter((x) => x === id || ids.includes(x));
    setChosen(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  if (!days.size) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Your rules</h3>
        <button onClick={() => setEditing((e) => !e)} className="text-xs font-medium text-brand hover:underline">
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>

      {editing && (
        <div className="rounded-xl border border-gray-100 bg-surface p-3 space-y-2">
          {RULES.map((r) => (
            <label key={r.id} className="flex items-start gap-3 text-sm cursor-pointer">
              <input type="checkbox" className="mt-1" checked={ids.includes(r.id)} onChange={() => toggle(r.id)} />
              <span>
                <span className="font-medium text-ink">{r.label}</span>
                <span className="block text-xs text-gray-500">{r.about}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {results.length === 0 && !editing && (
        <p className="text-sm text-gray-500 text-center py-2">Pick the rules you follow to see days left.</p>
      )}
      {results.map((r) => <RuleCard key={r.id} result={r} />)}

      {results.length > 0 && (
        <p className="text-[11px] text-gray-400 leading-relaxed">
          Counts come from your trips and calendar, including trips you've planned. They're estimates to help you plan,
          not tax or legal advice. Check with an advisor before you rely on them.
        </p>
      )}
    </section>
  );
}
