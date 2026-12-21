-- Billing on (end of the beta, Dec 2026). Waldo Plus features now need a
-- subscription; see BILLING_ENABLED in functions/_shared/plans.js (keep the two
-- in step).
--
-- Every account is one person, so the number of people you share with is no
-- longer a paid feature: Free and Plus both get the 500 ceiling (was 50 on
-- Free). Keep in step with FREE_CONNECTION_LIMIT / MAX_CONNECTIONS in plans.js.
create or replace function public.waldo_billing_enabled() returns boolean
  language sql immutable as $$ select true $$;

create or replace function public.waldo_enforce_connection_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  existing integer;
begin
  if auth.uid() is null then
    return new;
  end if;
  select count(*) into existing from public.connections where user_id = new.user_id;
  if existing >= 500 then
    raise exception 'You can share with up to 500 people.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
