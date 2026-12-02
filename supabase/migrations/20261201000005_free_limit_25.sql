-- People limits on connections, checked when a signed-in user adds someone
-- (the app, inviteUser). Keep in step with functions/_shared/plans.js.
--   * Hard ceiling of 500 per account (MAX_CONNECTIONS): always on, on every
--     plan, even during the beta. Updates go to people who didn't sign up
--     themselves, so this stops a huge imported list from being emailed.
--   * Free plan: 25 (FREE_CONNECTION_LIMIT, was 50), only once billing is on
--     (waldo_billing_enabled()).
-- Inserts by the system (service role, e.g. someone confirming they want to
-- follow a public profile, which is double opt-in) are not limited.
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
  if existing >= 25 then
    raise exception 'The Free plan includes up to 25 people. Upgrade to Waldo Plus to add more.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
