import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { parseISO } from 'date-fns';
import { Bell } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { assignDays, localToday } from '@/lib/dayAssignments';
import { RULES, evaluateRule, ruleNote, suggestRules } from '@/lib/residencyRules';
import { formatDate, t, tn, translator } from '@/lib/i18n';

// Where you stand on each tax and visa rule you follow: days so far, days your
// planned trips add, and days left. Which rules show is saved on the profile
// (users.residency_rules, also read by the day-limit alerts); until you pick,
// they're suggested from the countries in your trips. Rules picked before they
// moved to the profile are still read from this browser.
const STORAGE_KEY = 'waldo.residencyRules';

const readChosen = () => {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(v) ? v.filter((id) => RULES.some((r) => r.id === id)) : null;
  } catch {
    return null;
  }
};

const nice = (d) => formatDate(parseISO(d));

function RuleCard({ result }) {
  const { used, planned, limit, left, met, lastSafeDay, assumed, about, label, id } = result;
  const plannedPct = id === 'feie-330' ? 0 : Math.min(100 - Math.round((used / limit) * 100), Math.round((planned / limit) * 100));
  // FEIE is a target to reach; the others are lines to stay under.
  const good = id === 'feie-330' ? met : !met;
  const big = id === 'feie-330' ? `${used}` : `${used + planned}`;

  return (
    <div className="rounded-xl border border-gray-100 bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{t(label)}</p>
          <p className="text-xs text-gray-500 mt-0.5" title={t(about)}>{t(result.short)}</p>
        </div>
        <div className="text-end shrink-0">
          <p className="font-display text-3xl leading-none text-ink">{big}<span className="text-base text-gray-400"> / {limit}</span></p>
          {planned > 0 && id !== 'feie-330' && <p className="text-[11px] text-gray-400 mt-1">{t('{used} so far + {planned} planned', { used, planned })}</p>}
        </div>
      </div>

      <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden flex">
        <div className={`h-full ${good ? 'bg-brand' : 'bg-red-500'}`} style={{ width: `${Math.round((used / limit) * 100)}%`, maxWidth: '100%' }} />
        {plannedPct > 0 && <div className={`h-full ${good ? 'bg-brand/40' : 'bg-red-300'}`} style={{ width: `${plannedPct}%` }} />}
      </div>

      <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs">
        <span className={good ? 'text-gray-600' : 'text-red-600 font-medium'}>{ruleNote(result, translator())}</span>
        {id === 'feie-330' && (
          <span className="text-gray-500">
            {left >= 0 ? t('{n} US or travel days left in the last 12 months', { n: left }) : t('{n} US or travel days over in the last 12 months', { n: -left })}
          </span>
        )}
        {lastSafeDay && <span className="text-gray-500">{t('Last safe day if you stay: {date}', { date: nice(lastSafeDay) })}</span>}
      </div>
      {assumed > 0 && (
        <p className="mt-1 text-[11px] text-gray-400" title={t('Days with no trip logged count where you last were.')}>
          {tn(assumed, 'Includes {n} assumed day.', 'Includes {n} assumed days.')}
        </p>
      )}
    </div>
  );
}

export default function ResidencyRules({ locations }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const today = localToday();
  const days = useMemo(
    () => assignDays(locations || [], today, { until: `${Number(today.slice(0, 4)) + 1}-12-31` }),
    [locations, today],
  );
  const saved = Array.isArray(user?.residency_rules) ? user.residency_rules.filter((id) => RULES.some((r) => r.id === id)) : null;
  const [chosen, setChosen] = useState(() => saved ?? readChosen());
  const [alertsOn, setAlertsOn] = useState(user?.limit_alerts !== false);
  const [editing, setEditing] = useState(false);
  const ids = chosen ?? suggestRules(days);

  const results = useMemo(() => ids.map((id) => evaluateRule(id, days, today)), [ids, days, today]);

  const toggle = (id) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : RULES.map((r) => r.id).filter((x) => x === id || ids.includes(x));
    setChosen(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    save({ residency_rules: next });
  };

  const save = async (fields) => {
    try {
      await waldo.auth.updateMe(fields);
      queryClient.setQueryData(['currentUser'], (u) => (u ? { ...u, ...fields } : u));
    } catch (e) {
      console.error('Saving rules failed', e);
    }
  };

  const toggleAlerts = () => {
    const on = !alertsOn;
    setAlertsOn(on);
    // Save the rules too, so the alerts follow what's on screen.
    save(chosen || saved ? { limit_alerts: on } : { limit_alerts: on, residency_rules: ids });
  };

  if (!days.size) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">{t('Your rules')}</h3>
        <button onClick={() => setEditing((e) => !e)} className="text-xs font-medium text-brand hover:underline">
          {editing ? t('Done') : t('Edit')}
        </button>
      </div>

      {editing && (
        <div className="rounded-xl border border-gray-100 bg-surface p-3 space-y-2">
          {RULES.map((r) => (
            <label key={r.id} className="flex items-start gap-3 text-sm cursor-pointer">
              <input type="checkbox" className="mt-1" checked={ids.includes(r.id)} onChange={() => toggle(r.id)} />
              <span>
                <span className="font-medium text-ink">{t(r.label)}</span>
                <span className="block text-xs text-gray-500">{t(r.about)}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {results.length === 0 && !editing && (
        <p className="text-sm text-gray-500 text-center py-2">{t('Pick the rules you follow to see days left.')}</p>
      )}
      {results.map((r) => <RuleCard key={r.id} result={r} />)}

      {results.length > 0 && (
        <label className="flex items-start gap-3 rounded-xl border border-gray-100 bg-surface p-3 text-sm cursor-pointer">
          <input type="checkbox" className="mt-1" checked={alertsOn} onChange={toggleAlerts} />
          <span>
            <span className="flex items-center gap-1.5 font-medium text-ink"><Bell className="w-3.5 h-3.5 text-brand" />{' '}{t('Email me before I hit a limit')}</span>
            <span className="block text-xs text-gray-500">{t('At 30, 14 and 7 days left, and if your planned trips go over. Counts your planned trips.')}</span>
          </span>
        </label>
      )}

      {results.length > 0 && (
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {t('Counts come from your trips and calendar, including trips you\'ve planned. They\'re estimates to help you plan, not tax or legal advice. Check with an advisor before you rely on them.')}
        </p>
      )}
    </section>
  );
}
