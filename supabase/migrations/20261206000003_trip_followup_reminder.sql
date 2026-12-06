-- A second "where are you now?" email 3 days after a stay ends with nothing
-- newer (checkEndingTrips). Stays that ended before today are marked as done so
-- the first run doesn't email old trips, except those that ended in the last
-- few days, which are still worth asking about.
alter table public.location_events
  add column if not exists reminder_followup_sent boolean not null default false;

update public.location_events
  set reminder_followup_sent = true
  where end_date < current_date - 7;
