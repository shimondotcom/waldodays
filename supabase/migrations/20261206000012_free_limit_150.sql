-- Free plan: up to 150 people (was 10), so photo updates reach a whole circle
-- on Free. Same rule as 20261206000007_freemium.sql otherwise: the 500 ceiling
-- is always on, and the Free limit applies only once billing is on
-- (waldo_billing_enabled()). Keep in step with FREE_CONNECTION_LIMIT in
-- functions/_shared/plans.js.
create or replace function public.waldo_enforce_connection_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_plan text;
  existing integer;
begin
  if auth.uid() is null then
    return new;
  end if;
  select count(*) into existing from public.connections where user_id = new.user_id;
  if existing >= 500 then
    raise exception 'You can share with up to 500 people.' using errcode = 'P0001';
  end if;
  if not public.waldo_billing_enabled() then
    return new;
  end if;
  select plan into owner_plan from public.users where id = new.user_id;
  if coalesce(owner_plan, 'free') = 'plus' then
    return new;
  end if;
  if existing >= 150 then
    raise exception 'The Free plan includes up to 150 people. Upgrade to Waldo Plus to add more.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
