-- X profile location sync is back: X's v2 API can update a profile location
-- (PUT /2/users/me). It was paused in 20261206000011_pause_twitter_sync.sql.
-- See supabase/functions/_shared/twitter.ts.

-- X's OAuth 2.0 replaces OAuth 1.0a, which X closed to new apps in Dec 2026.
-- Nobody was connected, so there are no old tokens to carry over.
alter table public.twitter_connections
  add column if not exists refresh_token text,
  add column if not exists token_expires_at timestamptz,
  drop column if exists access_token_secret;
alter table public.status_oauth_states add column if not exists code_verifier text;

-- Tokens are for the server only, like status_connections: the browser asks
-- functions/twitterGetConnection for the connection's state.
drop policy if exists twitter_connections_owner on public.twitter_connections;
revoke all on public.twitter_connections from anon, authenticated;

-- X shows the same place as the email signature and Slack status: today's
-- confirmed stay, else the last one. Every trip is private now, so visibility
-- no longer matters, and neither does the home base.
drop trigger if exists waldo_home_base_twitter_sync on public.users;
drop function if exists public.waldo_home_base_twitter_sync();

create or replace function public.waldo_location_event_twitter_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_email text := coalesce(new.created_by, old.created_by);
begin
  if tg_op = 'UPDATE'
     and new.city is not distinct from old.city
     and new.country is not distinct from old.country
     and new.start_date is not distinct from old.start_date
     and new.end_date is not distinct from old.end_date
     and new.needs_review is not distinct from old.needs_review then
    return null;
  end if;
  if owner_email is not null and exists (
    select 1 from public.twitter_connections tc
      join public.users u on u.id = tc.user_id
     where u.email = owner_email and tc.auto_sync
  ) then
    perform public.waldo_call_function('twitterSyncLocation', jsonb_build_object('user_email', owner_email));
  end if;
  return null;
end $$;

select cron.alter_job(jobid, active := true) from cron.job where jobname = 'waldo-twitter-sync';
