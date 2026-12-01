-- Free plan: up to 25 people (was 50) once billing is on. Keep in step with
-- FREE_CONNECTION_LIMIT in functions/_shared/plans.js. Billing is still off
-- (waldo_billing_enabled() = false), so this changes nothing until launch.
create or replace function public.waldo_enforce_connection_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_plan text;
  existing integer;
begin
  if not public.waldo_billing_enabled() or auth.uid() is null then
    return new;
  end if;
  select plan into owner_plan from public.users where id = new.user_id;
  if coalesce(owner_plan, 'free') = 'plus' then
    return new;
  end if;
  select count(*) into existing from public.connections where user_id = new.user_id;
  if existing >= 25 then
    raise exception 'The Free plan includes up to 25 people. Upgrade to Waldo Plus to add more.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
