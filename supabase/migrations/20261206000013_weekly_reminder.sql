-- The Sunday-evening "How was your week?" reminder (functions/sendWeeklyReminders).
--   users.weekly_reminder: on by default; people turn it off in Profile or with
--     the one-click link in the email (functions/unsubscribeReminder).
--   users.weekly_reminder_sent_at: when the last one went out, so nobody gets
--     two in a week.
-- The job runs hourly and only emails people whose local time (users.timezone,
-- saved by the app from the browser) is Sunday 18:00-18:59.
alter table public.users
  add column if not exists weekly_reminder boolean not null default true,
  add column if not exists weekly_reminder_sent_at timestamptz;

grant update (weekly_reminder) on public.users to authenticated;

select cron.schedule('waldo-weekly-reminder', '23 * * * *', $$select public.waldo_call_function('sendWeeklyReminders')$$);
