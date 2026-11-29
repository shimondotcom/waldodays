-- Scheduled jobs and the LocationEvent trigger (replacing Base44 workflows).
--
-- Edge functions that only the scheduler may call check the "x-waldo-internal"
-- header against a random secret kept in Supabase Vault. The secret is created
-- here and never has to be copied anywhere by hand.
--
-- Before this runs, the project URL must be stored in Vault once:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'internal_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'internal_secret');
  end if;
end $$;

-- Used by edge functions (service role only) to check the internal header.
create or replace function public.waldo_check_internal_secret(candidate text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from vault.decrypted_secrets
     where name = 'internal_secret' and decrypted_secret = candidate
  )
$$;
revoke all on function public.waldo_check_internal_secret(text) from public, anon, authenticated;
grant execute on function public.waldo_check_internal_secret(text) to service_role;

-- POSTs to an edge function with the internal header.
create or replace function public.waldo_call_function(fn text, payload jsonb default '{}'::jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  base_url text;
  secret text;
begin
  select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'internal_secret';
  if base_url is null or secret is null then
    raise warning 'waldo_call_function: project_url or internal_secret missing from vault';
    return null;
  end if;
  return net.http_post(
    url := rtrim(base_url, '/') || '/functions/v1/' || fn,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-waldo-internal', secret),
    body := payload,
    timeout_milliseconds := 60000
  );
end $$;
revoke all on function public.waldo_call_function(text, jsonb) from public, anon, authenticated;

-- "Daily Morning Location Notifications" and "Daily Location Expiry Reminder" (06:00 UTC)
select cron.schedule('waldo-daily-arrivals', '0 6 * * *', $$select public.waldo_call_function('checkDailyArrivals')$$);
select cron.schedule('waldo-ending-trips',   '0 6 * * *', $$select public.waldo_call_function('checkEndingTrips')$$);

-- "Proximity Friend Alert": LocationEvent create/update where
-- proximity_notified != true and visibility != 'private'
create or replace function public.waldo_location_event_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.proximity_notified, false) = false and new.visibility is distinct from 'private' then
    perform public.waldo_call_function('checkProximityFriends', jsonb_build_object(
      'event', jsonb_build_object('type', lower(tg_op), 'entity_name', 'LocationEvent', 'entity_id', new.id),
      'data', to_jsonb(new),
      'old_data', case when tg_op = 'UPDATE' then to_jsonb(old) else null end
    ));
  end if;
  return new;
end $$;

create trigger waldo_proximity_alert
  after insert or update on public.location_events
  for each row execute function public.waldo_location_event_changed();
