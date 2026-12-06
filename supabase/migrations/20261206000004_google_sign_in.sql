-- Signing up / in with Google (googleCalendarConnect 'signin_start') starts
-- before there's a Waldo account, so its OAuth state has no user yet.
alter table public.calendar_oauth_states alter column user_id drop not null;
