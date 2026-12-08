-- Waldo Pro: your own domain (e.g. updates.mayacohen.com).
--
-- One domain per user does two jobs:
--   * email: updates, invites and "Where are you?" go out from
--     <from_local>@<domain> through Resend, in the sender's own name (no "via Waldo").
--   * web: the links in those emails open on https://<domain> (Vercel serves the
--     same app there; src/lib/customDomain.js shows the owner's page).
-- Every email still says "Powered by Waldo" at the bottom.
--
-- Rows are written only by the customDomain / checkCustomDomains edge functions
-- (service role). The browser reads its own row through customDomain 'status',
-- and anyone can resolve a live domain to its owner's public page with
-- waldo_custom_domain_site(host).

-- users.plan gets a third value: 'pro' (Waldo Pro, everything in Plus and your own domain).
alter table public.users drop constraint if exists users_plan_check;
alter table public.users add constraint users_plan_check check (plan in ('free', 'plus', 'pro'));

create table if not exists public.custom_domains (
  id uuid primary key default gen_random_uuid(),
  user_id text not null unique references public.users(id) on delete cascade,
  domain text not null unique check (domain = lower(domain)),
  from_local text not null default 'hello' check (from_local ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  -- Resend (sending)
  resend_domain_id text,
  resend_created boolean not null default false, -- false: the domain was already in our Resend account; never delete it there
  email_status text not null default 'pending' check (email_status in ('pending', 'verified', 'failed')),
  email_records jsonb not null default '[]'::jsonb,
  email_verified_at timestamptz,
  -- Vercel (web)
  web_status text not null default 'pending' check (web_status in ('pending', 'verified')),
  web_records jsonb not null default '[]'::jsonb,
  web_verified_at timestamptz,
  -- Housekeeping
  last_checked_at timestamptz,
  last_error text,
  live_notified_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

alter table public.custom_domains enable row level security;
grant select, insert, update, delete on public.custom_domains to service_role;

-- Public: which page a live custom domain shows. Returns nothing for unknown,
-- unverified or lapsed (no longer Pro) domains, so the app falls back to waldo.community.
create or replace function public.waldo_custom_domain_site(host text)
returns table (domain text, profile_slug text, display_name text, avatar text)
language sql stable security definer set search_path = public as $$
  select d.domain,
         coalesce(u.username, u.profile_id),
         coalesce(nullif(u.display_name, ''), nullif(u.full_name, ''), split_part(u.email, '@', 1)),
         u.avatar
    from public.custom_domains d
    join public.users u on u.id = d.user_id
   where d.domain = lower(regexp_replace(coalesce(host, ''), '^www\.', ''))
     and d.web_status = 'verified'
     and (not public.waldo_billing_enabled() or u.plan = 'pro')
   limit 1
$$;

revoke all on function public.waldo_custom_domain_site(text) from public;
grant execute on function public.waldo_custom_domain_site(text) to anon, authenticated, service_role;

-- Pro is sold in sending volumes (PRO_VOLUMES in functions/_shared/plans.js).
-- stripeWebhook stores the volume; users can't change it (no column grant).
alter table public.users add column if not exists pro_monthly_emails integer;

-- People a Pro volume step can share with. Keep in step with PRO_VOLUMES.
create or replace function public.waldo_pro_people_limit(monthly_emails integer) returns integer
language sql immutable as $$
  select case
    when coalesce(monthly_emails, 0) > 50000 then 25000
    when monthly_emails > 25000 then 12000
    when monthly_emails > 10000 then 6000
    when monthly_emails > 2500 then 2500
    else 500
  end
$$;

-- The people limit. Same rule as 20261210000001_free_limit_50.sql (Free: 50
-- once billing is on; everyone: 500), except that Pro counts as paid and its
-- ceiling grows with its volume.
create or replace function public.waldo_enforce_connection_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner_plan text;
  owner_emails integer;
  ceiling integer := 500;
  existing integer;
begin
  if auth.uid() is null then
    return new;
  end if;
  select plan, pro_monthly_emails into owner_plan, owner_emails from public.users where id = new.user_id;
  if public.waldo_billing_enabled() and owner_plan = 'pro' then
    ceiling := greatest(500, public.waldo_pro_people_limit(owner_emails));
  end if;
  select count(*) into existing from public.connections where user_id = new.user_id;
  if existing >= ceiling then
    raise exception 'You can share with up to % people.', ceiling using errcode = 'P0001';
  end if;
  if not public.waldo_billing_enabled() then
    return new;
  end if;
  if coalesce(owner_plan, 'free') in ('plus', 'pro') then
    return new;
  end if;
  if existing >= 50 then
    raise exception 'The Free plan includes up to 50 people. Upgrade to Waldo Plus to add more.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Re-check domains still waiting on DNS (and live ones, daily) every 10 minutes.
select cron.schedule('waldo-custom-domains', '*/10 * * * *', $$select public.waldo_call_function('checkCustomDomains')$$);
