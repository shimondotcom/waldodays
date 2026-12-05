-- Google Calendar sync: Waldo reads your calendar, finds trips (flights, hotel
-- stays, multi-day events somewhere else) and adds them to your journal as
-- location_events with source = 'google_calendar'. The existing daily job
-- (checkDailyArrivals) then emails your people on the day you arrive, exactly
-- as for trips added by hand.
--
-- Tokens live in calendar_connections, which only the service role can read:
-- the browser asks functions/googleCalendar for the connection's status.

create table public.calendar_connections (
  id text primary key default public.waldo_new_id(),
  user_id text not null unique,
  user_email text not null,
  provider text not null default 'google' check (provider in ('google')),
  google_email text,
  refresh_token text,
  access_token text,
  access_token_expires_at timestamptz,
  -- true: trips found in the calendar are shared (emailed on arrival day).
  -- false: they're added as private and wait for you to share or dismiss them.
  auto_share boolean not null default true,
  status text not null default 'active' check (status in ('active', 'error', 'revoked')),
  last_synced_at timestamptz,
  last_error text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create trigger calendar_connections_touch before update on public.calendar_connections
  for each row execute function public.waldo_touch();

alter table public.calendar_connections enable row level security;
-- No policies: service role only.
revoke all on public.calendar_connections from anon, authenticated;
grant select, insert, update, delete on public.calendar_connections to service_role;

-- One-time "state" values for the OAuth round trip (expire after 30 minutes).
create table public.calendar_oauth_states (
  state text primary key,
  user_id text not null,
  created_date timestamptz not null default now()
);
alter table public.calendar_oauth_states enable row level security;
revoke all on public.calendar_oauth_states from anon, authenticated;
grant select, insert, update, delete on public.calendar_oauth_states to service_role;

-- Trips found in the calendar that you deleted, so the next sync doesn't add
-- them back.
create table public.calendar_dismissals (
  user_id text not null,
  calendar_event_id text not null,
  created_date timestamptz not null default now(),
  primary key (user_id, calendar_event_id)
);
alter table public.calendar_dismissals enable row level security;
revoke all on public.calendar_dismissals from anon, authenticated;
grant select, insert, update, delete on public.calendar_dismissals to service_role;

-- Trips from the calendar that wait for you to share them (auto_share off).
alter table public.location_events add column needs_review boolean not null default false;

create unique index location_events_calendar_key
  on public.location_events (created_by_id, calendar_event_id)
  where calendar_event_id is not null;

-- When you delete a calendar trip yourself (not the sync), remember it.
create or replace function public.waldo_calendar_trip_deleted() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.source = 'google_calendar' and old.calendar_event_id is not null and old.created_by_id is not null
     and coalesce(auth.jwt() ->> 'role', '') = 'authenticated' then
    insert into public.calendar_dismissals (user_id, calendar_event_id)
    values (old.created_by_id, old.calendar_event_id)
    on conflict do nothing;
  end if;
  return old;
end $$;

create trigger waldo_calendar_trip_deleted
  after delete on public.location_events
  for each row execute function public.waldo_calendar_trip_deleted();

-- Sync every connected calendar every 2 hours (at :17), so a trip added in
-- the morning is in place before the 06:00 UTC arrival emails.
select cron.schedule('waldo-calendar-sync', '17 */2 * * *', $$select public.waldo_call_function('syncGoogleCalendars')$$);
