// Day-limit alerts (Waldo Plus): which rules to email someone about today.
//
// Each rule the user follows (src/lib/residencyRules.js) gets a level from how
// many days are left, counting the trips they've planned: 30, 14 or 7 days
// away, or 'over' when their trips go past the limit. An email goes out when
// the level gets more serious than the last one sent for that rule, so each
// level is sent once. When they're more than 30 days away again (a new tax year,
// or an old Schengen stay dropping out of the window) the rule is cleared and
// can alert again.
//
// Rules whose outcome is already settled never alert (quietRules): you're past
// the line on days already lived, so a warning can't change anything, or you
// were over it last year too, so it's simply where you live (an Israeli
// resident doesn't need warning about Israel's 183 days).
//
// No I/O: tested by node scripts/test-limit-alerts.mjs, used by
// functions/sendLimitAlerts.

import { createTranslator, ENGLISH } from '../../supabase/functions/_shared/translate.js';
import { evaluateRule, ruleNote } from './residencyRules.js';

// Calendar-year rules, where last year's result says where you usually live.
const YEARLY = new Set(['il-183', 'il-425', 'us-spt']);

/**
 * The followed rules not worth alerting on today.
 * @param {string[]} ids rule ids
 * @param {Map} days from assignDays()
 * @param {string} today 'YYYY-MM-DD'
 * @returns {Set<string>}
 */
export function quietRules(ids, days, today) {
  const past = new Map([...days].filter(([, day]) => !day?.planned));
  const lastYearEnd = `${Number(today.slice(0, 4)) - 1}-12-31`;
  const quiet = new Set();
  for (const id of ids) {
    if (alertLevel(evaluateRule(id, past, today)) === 'over') quiet.add(id);
    else if (YEARLY.has(id) && evaluateRule(id, past, lastYearEnd).met) quiet.add(id);
  }
  return quiet;
}

export const ALERT_DAYS = [30, 14, 7];

const ORDER = [null, 30, 14, 7, 'over'];

/** The alert level for one evaluateRule() result: null, 30, 14, 7 or 'over'. */
export function alertLevel(result) {
  if (!result) return null;
  // FEIE is a target to reach: "left" is the US or travel days you can still
  // spend in the last 12 months. The others are lines to stay under.
  const over = result.id === 'feie-330' ? !result.met && result.left < 0 : result.met;
  if (over) return 'over';
  if (result.left < 0) return null; // e.g. Israel 30 + 425 below the 30-day floor
  for (const d of [...ALERT_DAYS].reverse()) if (result.left <= d) return d;
  return null;
}

const rank = (level) => ORDER.indexOf(level ?? null);

/**
 * @param {object[]} results evaluateRule() results for the rules the user follows
 * @param {Record<string, {level: number|'over', at: string}>} sent users.limit_alerts_sent
 * @param {string} today 'YYYY-MM-DD'
 * @returns {{alerts: {result: object, level: number|'over'}[], sent: object, changed: boolean}}
 */
export function nextAlerts(results, sent = {}, today) {
  const next = { ...(sent || {}) };
  const alerts = [];
  let changed = false;
  const followed = new Set(results.map((r) => r.id));
  for (const id of Object.keys(next)) {
    if (!followed.has(id)) { delete next[id]; changed = true; }
  }
  for (const result of results) {
    const level = alertLevel(result);
    const last = next[result.id]?.level ?? null;
    if (level === null) {
      if (last !== null) { delete next[result.id]; changed = true; }
      continue;
    }
    if (rank(level) > rank(last)) {
      alerts.push({ result, level });
      next[result.id] = { level, at: today };
      changed = true;
    }
  }
  return { alerts, sent: next, changed };
}

/** One line for the email and the subject, in the translator's language. */
export function alertLine({ result, level }, translator = createTranslator(ENGLISH)) {
  const { t, tn } = translator;
  const label = t(result.label);
  if (level === 'over') return `${label}. ${ruleNote(result, translator)}`;
  if (result.id === 'feie-330') {
    return tn(result.left, '{label} ({n} US or travel day left in the last 12 months)', '{label} ({n} US or travel days left in the last 12 months)', { label });
  }
  return tn(result.left, '{label} ({n} day left)', '{label} ({n} days left)', { label });
}
