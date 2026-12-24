-- Days checked against iPhone photos (Dec 2026). The app reads when and where
-- photos were taken on the phone; only what someone confirms there gets here:
--
--   location_events with source = 'iphone_photos': past stays they confirmed.
--     Always private and marked as already handled, so they never email
--     anyone, and never change the city people see (currentPlace()).
--   photo_days: days a photo backs up, as a date and a country ('IL') or US
--     state ('US-NY'), for the "photo" note in their day record.
--
-- Deploy the functions that use _shared/currentPlace.ts before running this:
-- until it runs, the app can't save anything.
alter table public.location_events drop constraint if exists location_events_source_check;
alter table public.location_events add constraint location_events_source_check
  check (source in ('manual', 'google_calendar', 'iphone_photos'));

create table public.photo_days (
  user_id text not null references public.users (id) on delete cascade,
  date date not null,
  region text not null check (region ~ '^[A-Z]{2}(-[A-Z]{2})?$'),
  created_date timestamptz not null default now(),
  primary key (user_id, date, region)
);
alter table public.photo_days enable row level security;
revoke all on public.photo_days from anon, authenticated;
grant select, insert, delete on public.photo_days to authenticated;
grant select, insert, update, delete on public.photo_days to service_role;
create policy photo_days_own on public.photo_days for all to authenticated
  using (user_id = public.waldo_uid()) with check (user_id = public.waldo_uid());

-- Saves one year of the app's photo check, all of it or none. Saving the same
-- stay or day again changes nothing.
create or replace function public.save_photo_days(p_trips jsonb, p_days jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  me text := public.waldo_uid();
  trips_added integer;
  days_added integer;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if jsonb_array_length(coalesce(p_trips, '[]')) > 1000 or jsonb_array_length(coalesce(p_days, '[]')) > 5000 then
    raise exception 'Too many days at once' using errcode = '22023';
  end if;

  insert into public.location_events (
    city, state, state_code, country, country_code, coordinates, start_date, end_date,
    source, visibility, is_precise, notification_sent, reminder_sent, reminder_pre_sent,
    reminder_followup_sent, proximity_notified, created_by_id
  )
  select t.city, t.state, t.state_code, t.country, t.country_code, t.coordinates, t.start_date, t.end_date,
         'iphone_photos', 'private', false, true, true, true, true, true, me
    from jsonb_to_recordset(coalesce(p_trips, '[]')) as t (
           city text, state text, state_code text, country text, country_code text,
           coordinates jsonb, start_date date, end_date date)
   where t.start_date <= t.end_date
     and t.end_date <= current_date + 1 -- today can be a day ahead of UTC
     and not exists (
       select 1 from public.location_events e
        where e.created_by_id = me and e.source = 'iphone_photos'
          and e.start_date = t.start_date and e.country = t.country and e.city = t.city);
  get diagnostics trips_added = row_count;

  insert into public.photo_days (user_id, date, region)
  select distinct me, d.date, d.region
    from jsonb_to_recordset(coalesce(p_days, '[]')) as d (date date, region text)
   where d.date <= current_date + 1
  on conflict do nothing;
  get diagnostics days_added = row_count;

  return jsonb_build_object('trips', trips_added, 'days', days_added);
end $$;
revoke all on function public.save_photo_days(jsonb, jsonb) from public, anon;
grant execute on function public.save_photo_days(jsonb, jsonb) to authenticated;

-- Past stays from photos never touch X, GitHub or Slack.
create or replace function public.waldo_location_event_twitter_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_email text := coalesce(new.created_by, old.created_by);
begin
  if coalesce(new.source, old.source) = 'iphone_photos' then
    return null;
  end if;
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

create or replace function public.waldo_location_event_work_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_email text := coalesce(new.created_by, old.created_by);
begin
  if coalesce(new.source, old.source) = 'iphone_photos' then
    return null;
  end if;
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
