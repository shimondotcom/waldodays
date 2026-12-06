-- Freemium: a Free plan again, for up to 10 people (replaces the paid-only rule
-- in 20261206000005_paid_only.sql). Keep in step with functions/_shared/plans.js.
--
-- People limits, checked when a signed-in user adds someone (the app,
-- inviteUser):
--   * Hard ceiling of 500 per account (MAX_CONNECTIONS): always on, on every
--     plan, even during the beta.
--   * Free plan: 10 (FREE_CONNECTION_LIMIT), only once billing is on
--     (waldo_billing_enabled()). users.plan = 'plus' means Waldo Plus (an
--     active subscription or trial).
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
  if existing >= 10 then
    raise exception 'The Free plan includes up to 10 people. Upgrade to Waldo Plus to add more.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
