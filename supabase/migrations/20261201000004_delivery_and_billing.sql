-- Delivery tracking and billing.
--
-- deliveries: one row per message sent (or deliberately not sent) to one
-- person for one trip update. Resend webhooks (functions/resendWebhook) move
-- the row through sent -> delivered / bounced / complained and record opens
-- and clicks. Not readable from the browser: the app goes through
-- functions/getDeliveryReport, which filters what each plan sees.
--
-- users.plan & co: kept in sync with Stripe by functions/stripeWebhook. Users
-- can't change these columns themselves (column grants only allow a few safe
-- columns, see 20261129000001_schema.sql).

create table public.deliveries (
  id text primary key default public.waldo_new_id(),
  location_event_id text not null,
  sender_user_id text not null,
  connection_id text,
  recipient_email text,
  recipient_name text,
  kind text not null default 'update' check (kind in ('update', 'nudge')),
  channel text not null default 'email' check (channel in ('email', 'sms', 'whatsapp')),
  -- queued: about to send; sent: accepted by the provider; delivered: accepted by
  -- the recipient's mail server; delayed: still retrying; bounced / complained /
  -- failed: did not reach them; digest: they get it in their daily/weekly digest;
  -- skipped: not sent (e.g. the address bounced before; see error).
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'delivered', 'delayed', 'bounced', 'complained', 'failed', 'digest', 'skipped')),
  provider_id text unique,
  error text,
  sent_at timestamptz,
  delivered_at timestamptz,
  opened_at timestamptz,
  open_count integer not null default 0,
  clicked_at timestamptz,
  bounced_at timestamptz,
  complained_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index deliveries_event_idx on public.deliveries (location_event_id);
create index deliveries_sender_idx on public.deliveries (sender_user_id, created_date desc);
create index deliveries_connection_idx on public.deliveries (connection_id);
create trigger deliveries_updated_date before update on public.deliveries
  for each row execute function public.waldo_touch();

alter table public.deliveries enable row level security;
grant select, insert, update, delete on public.deliveries to service_role;

-- Whether a connection's address still works. Set by the Resend webhook; a
-- bounced or complained address is skipped until the owner changes the email.
alter table public.connections
  add column email_status text not null default 'ok' check (email_status in ('ok', 'bounced', 'complained'));

create or replace function public.waldo_reset_connection_email_status() returns trigger
language plpgsql as $$
begin
  if new.connected_user_email is distinct from old.connected_user_email then
    new.email_status := 'ok';
  end if;
  return new;
end;
$$;
create trigger connections_reset_email_status before update on public.connections
  for each row execute function public.waldo_reset_connection_email_status();

-- Billing.
alter table public.users
  add column plan text not null default 'free' check (plan in ('free', 'plus')),
  add column plan_status text,
  add column plan_interval text check (plan_interval in ('month', 'year')),
  add column plan_current_period_end timestamptz,
  add column plan_cancel_at_period_end boolean not null default false,
  add column stripe_customer_id text unique,
  add column stripe_subscription_id text unique,
  -- Everyone who signs up during the beta is a founding member: they keep the
  -- features they had and get the founding price on Plus. When billing launches,
  -- set the default to false (see waldo_billing_enabled below).
  add column founding_member boolean not null default true;

-- The database side of the billing switch (BILLING_ENABLED in
-- functions/_shared/plans.js). Off during the beta: no people limit.
create or replace function public.waldo_billing_enabled() returns boolean
language sql immutable as $$ select false $$;

-- Free plan: up to 50 people, once billing is on. Enforced for inserts made by a signed-in user
-- (the app, inviteUser). Inserts by the system (service role, e.g. a stranger
-- confirming they want to follow a public profile) are not blocked: the cap
-- limits who you add, it never stops an update from going out.
-- Keep the number in step with FREE_CONNECTION_LIMIT in functions/_shared/plans.js.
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
  if existing >= 50 then
    raise exception 'The Free plan includes up to 50 people. Upgrade to Waldo Plus to add more.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger connections_enforce_limit before insert on public.connections
  for each row execute function public.waldo_enforce_connection_limit();
