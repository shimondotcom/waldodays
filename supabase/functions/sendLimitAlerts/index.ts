// Day-limit alerts, a Waldo Plus feature. Scheduled daily (06:30 UTC, see
// 20261221000003_day_limit_alerts.sql). For each Plus member (and admins) with
// alerts on, works out the tax and visa rules they follow from their trips,
// planned ones included, and emails them when a rule gets to 30, 14 or 7 days
// left, or their trips go over it. Each level is sent once per rule
// (users.limit_alerts_sent); the decision is src/lib/limitAlerts.js.
//
// The day counting is the same code the Dashboard runs (src/lib), so the email
// always matches what they see.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { limitAlertEmail } from '../_shared/emailTemplates.js';
import { emailTranslator } from '../_shared/emailTranslator.js';
import { reminderUnsubscribeUrl } from '../_shared/reminderToken.ts';
import { assignDays } from '../../../src/lib/dayAssignments.js';
import { RULES, evaluateRule, suggestRules } from '../../../src/lib/residencyRules.js';
import { alertLine, nextAlerts, quietRules } from '../../../src/lib/limitAlerts.js';

const RULE_IDS = new Set(RULES.map((r) => r.id));

/** Today's date where the user is ('YYYY-MM-DD'). */
function todayIn(timezone?: string | null): string {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: timezone || 'UTC' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

serve(async () => {
  const db = getServiceClient();
  const { data: users, error } = await db
    .from('users')
    .select('id, email, full_name, display_name, role, plan, timezone, language, residency_rules, limit_alerts, limit_alerts_sent, disabled, deleted')
    .eq('limit_alerts', true)
    .or('plan.in.(plus,pro),role.eq.admin');
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let sent = 0;
  const failures: string[] = [];
  for (const user of users || []) {
    if (user.disabled || user.deleted || !user.email) continue;
    try {
      const { data: locations, error: locError } = await db
        .from('location_events')
        .select('city, country, country_code, state, state_code, start_date, end_date, source')
        .eq('created_by', user.email);
      if (locError) throw locError;
      if (!locations?.length) continue;

      const today = todayIn(user.timezone);
      const days = assignDays(locations, today, { until: `${Number(today.slice(0, 4)) + 1}-12-31` });
      if (!days.size) continue;
      const ids = (Array.isArray(user.residency_rules) ? user.residency_rules : suggestRules(days))
        .filter((id: string) => RULE_IDS.has(id));
      // Already over on past days, or over last year too (where they live): no alert.
      const quiet = quietRules(ids, days, today);
      const results = ids.filter((id: string) => !quiet.has(id)).map((id: string) => evaluateRule(id, days, today));
      const next = nextAlerts(results, user.limit_alerts_sent || {}, today);

      if (next.alerts.length) {
        const name = String(user.display_name || user.full_name || '').trim();
        const translator = emailTranslator(user.language);
        const message = limitAlertEmail({
          firstName: name.split(/\s+/)[0] || '',
          lines: next.alerts.map((a) => alertLine(a, translator)),
          over: next.alerts.some((a) => a.level === 'over'),
          siteUrl: SITE_URL,
          translator,
        });
        await sendEmail(user.email, message.subject, message.html, 'Waldo', {
          translator,
          campaign: 'limit_alert',
          preheader: message.preheader,
          unsubscribeUrl: await reminderUnsubscribeUrl(user.id, 'limits'),
          reason: translator.t("You're getting this because you follow day limits on Waldo Plus."),
        });
        sent++;
      }
      if (next.changed) {
        const { error: saveError } = await db.from('users').update({ limit_alerts_sent: next.sent }).eq('id', user.id);
        if (saveError) throw saveError;
      }
    } catch (err) {
      console.error(`[sendLimitAlerts] ${user.id}:`, (err as Error).message);
      failures.push(user.id);
    }
  }
  return Response.json({ checked: users?.length || 0, sent, failed: failures.length });
}, { internal: true });
