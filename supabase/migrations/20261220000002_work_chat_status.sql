-- Work chat status: Waldo keeps a person's Slack status and Roam status bubble
-- set to the city they're in (city and country only, like the email
-- signature). See supabase/functions/_shared/workStatus.ts.
--
-- Tokens live in status_connections, which only the service role can read:
-- the browser asks functions/workStatus for each connection's state.

create table public.status_connections (
  id text primary key default public.waldo_new_id(),
  user_id text not null,
  user_email text not null,
  provider text not null check (provider in ('slack', 'roam', 'teams')),
  -- The Slack workspace / Roam it's connected to (several are allowed).
  account_id text not null default '',
  account_name text,
  external_user_id text,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  auto_sync boolean not null default true,
  status text not null default 'active' check (status in ('active', 'error', 'revoked')),
  -- What Waldo set last time; in Slack, a status that differs from this was
  -- typed by the person and is left alone.
  last_synced_status text,
  last_synced_at timestamptz,
  last_sync_error text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  unique (user_id, provider, account_id)
);
create index on public.status_connections (user_id);

create trigger status_connections_touch before update on public.status_connections
  for each row execute function public.waldo_touch();

alter table public.status_connections enable row level security;
-- No policies: service role only.
revoke all on public.status_connections from anon, authenticated;
grant select, insert, update, delete on public.status_connections to service_role;

-- One-time "state" values for the OAuth round trip (expire after 30 minutes).
create table public.status_oauth_states (
  state text primary key,
  user_id text not null,
  provider text not null,
  created_date timestamptz not null default now()
);
alter table public.status_oauth_states enable row level security;
revoke all on public.status_oauth_states from anon, authenticated;
grant select, insert, update, delete on public.status_oauth_states to service_role;

-- When someone's trips change, update their status straight away.
create or replace function public.waldo_location_event_work_status() returns trigger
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
    select 1 from public.status_connections sc
      join public.users u on u.id = sc.user_id
     where u.email = owner_email and sc.auto_sync and sc.status <> 'revoked'
  ) then
    perform public.waldo_call_function('syncWorkStatus', jsonb_build_object('user_email', owner_email));
  end if;
  return null;
end $$;

drop trigger if exists waldo_work_status on public.location_events;
create trigger waldo_work_status
  after insert or update or delete on public.location_events
  for each row execute function public.waldo_location_event_work_status();

-- Every hour: trips that start or end today, and Roam bubbles before they expire.
select cron.unschedule('waldo-work-status') where exists (select 1 from cron.job where jobname = 'waldo-work-status');
select cron.schedule('waldo-work-status', '17 * * * *', $$select public.waldo_call_function('syncWorkStatus', '{"all": true}'::jsonb)$$);
