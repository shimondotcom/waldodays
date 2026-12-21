-- Day-limit alerts (Waldo Plus, Dec 2026): an email when you're 30, 14 and 7
-- days from a tax or visa day limit you follow, and when your trips (planned
-- ones included) go over it. Sent daily by functions/sendLimitAlerts.
--
--   users.residency_rules: the rules you follow (ids from src/lib/residencyRules.js);
--     null means "the ones suggested from your trips". Was kept only in the browser.
--   users.limit_alerts: on by default; turned off on the Days page or with the
--     link in the email.
--   users.limit_alerts_sent: { rule_id: { level, at } }, the last alert per rule,
--     so each level goes out once (cleared when you're back over 30 days away).
alter table public.users
  add column if not exists residency_rules text[],
  add column if not exists limit_alerts boolean not null default true,
  add column if not exists limit_alerts_sent jsonb not null default '{}'::jsonb;

grant update (residency_rules, limit_alerts) on public.users to authenticated;

select cron.schedule('waldo-limit-alerts', '30 6 * * *', $$select public.waldo_call_function('sendLimitAlerts')$$);
