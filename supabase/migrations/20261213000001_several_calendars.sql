-- Several Google accounts per person (a work calendar and a personal one).
-- One row per Google account; the sync reads all of a person's accounts
-- together (functions/_shared/googleCalendar.ts, syncUser).
alter table public.calendar_connections drop constraint if exists calendar_connections_user_id_key;
alter table public.calendar_connections
  add constraint calendar_connections_user_google_key unique (user_id, google_email);
create index if not exists calendar_connections_user_idx on public.calendar_connections (user_id);

-- Trip keys (location_events.calendar_event_id, calendar_dismissals) from an
-- account start with its event_prefix, so two accounts' "primary" calendars
-- never share a key. Accounts connected before this keep their keys as they
-- were (''); a new one gets '<its id>/' (null here means that).
alter table public.calendar_connections add column if not exists event_prefix text;
update public.calendar_connections set event_prefix = '' where event_prefix is null;
