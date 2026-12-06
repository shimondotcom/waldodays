-- No free plan. Waldo is one paid plan (users.plan = 'plus' means an active
-- subscription or trial; 'free' now means "no subscription"). Keep in step with
-- functions/_shared/plans.js.
--
-- People limits, checked when a signed-in user adds someone (the app,
-- inviteUser):
--   * Hard ceiling of 500 per account (MAX_CONNECTIONS): always on, even
--     during the beta.
--   * Once billing is on (waldo_billing_enabled()), only subscribers can add
--     people. Without a subscription the account is read-only.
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
  if coalesce(owner_plan, 'free') <> 'plus' then
    raise exception 'Subscribe to Waldo to add people.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Founding members no longer keep features without a subscription; the
-- column stays for the record of who joined during the beta.
comment on column public.users.founding_member is 'Joined during the beta. No longer grants any features.';
