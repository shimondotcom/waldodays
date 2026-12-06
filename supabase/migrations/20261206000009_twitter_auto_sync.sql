-- X (Twitter) location auto-sync.
--
-- twitterSyncLocation puts a user's current location (the stay covering today,
-- else their home base; never a private stay) on their X profile. It runs:
--   * whenever one of their stays is added, changed or removed (trigger below),
--   * every hour for everyone with auto-sync on, so a trip that starts or ends
--     on a later day reaches X without them doing anything. X is only called
--     when the location differs from last_synced_location.

alter table public.twitter_connections
  add column if not exists last_synced_location text,
  add column if not exists last_synced_at timestamptz,
  add column if not exists last_sync_error text;

create or replace function public.waldo_location_event_twitter_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_email text := coalesce(new.created_by, old.created_by);
begin
  if tg_op = 'UPDATE'
     and new.city is not distinct from old.city
     and new.state is not distinct from old.state
     and new.country is not distinct from old.country
     and new.start_date is not distinct from old.start_date
     and new.end_date is not distinct from old.end_date
     and new.visibility is not distinct from old.visibility then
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

drop trigger if exists waldo_twitter_sync on public.location_events;
create trigger waldo_twitter_sync
  after insert or update or delete on public.location_events
  for each row execute function public.waldo_location_event_twitter_sync();

-- A home base change can change what goes on X too.
create or replace function public.waldo_home_base_twitter_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.home_city is distinct from old.home_city or new.home_country is distinct from old.home_country then
    if exists (select 1 from public.twitter_connections where user_id = new.id and auto_sync) then
      perform public.waldo_call_function('twitterSyncLocation', jsonb_build_object('user_email', new.email));
    end if;
  end if;
  return null;
end $$;

drop trigger if exists waldo_home_base_twitter_sync on public.users;
create trigger waldo_home_base_twitter_sync
  after update on public.users
  for each row execute function public.waldo_home_base_twitter_sync();

select cron.unschedule('waldo-twitter-sync') where exists (select 1 from cron.job where jobname = 'waldo-twitter-sync');
select cron.schedule('waldo-twitter-sync', '41 * * * *', $$select public.waldo_call_function('twitterSyncLocation', '{"all": true}'::jsonb)$$);
