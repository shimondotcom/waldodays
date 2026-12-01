-- Proximity: Waldo's weekly, AI-curated city guide and newsletter.
--
--   proximity_cities       one row per city with a guide page (/proximity/<slug>)
--   proximity_guides       one row per city per weekly issue
--   proximity_subscribers  newsletter sign-ups (double opt-in, per city)
--   proximity_deliveries   which subscriber got which issue (so a resend never duplicates)
--
-- Server-side only, like follow_requests: row level security is on with no
-- policies, and the public pages read through edge functions.
--
-- Issues are keyed by a Thursday (issue_date). The "current issue" flips to the
-- next Thursday at 00:00 UTC on Wednesday, which gives the generator a day and a
-- half before the newsletter goes out on Thursday morning, local time.

create or replace function public.proximity_issue_date(at timestamptz default now()) returns date
language sql stable as $$
  -- The Thursday on or before (UTC date + 1 day): Wed..Tue map to the Thursday
  -- of that week; Wednesday already maps to the coming Thursday.
  select (date_trunc('week', ((at at time zone 'utc')::date + 1 - 3)::timestamp)::date + 3)
$$;

create table public.proximity_cities (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  region text,
  country text,
  country_code text,
  lat double precision,
  lng double precision,
  timezone text,                         -- IANA name, used for the local send time
  mapbox_id text unique,                 -- the geocoder's id, to match repeat requests
  featured boolean not null default false,
  sort_order int not null default 100,
  last_requested_date timestamptz,       -- someone looked the city up on /proximity
  requested_ip text,
  generating_since timestamptz,          -- lock while a guide is being written
  generation_issue date,                 -- issue the attempts below belong to
  generation_attempts int not null default 0,
  last_error text,
  created_date timestamptz not null default now()
);

create table public.proximity_guides (
  id text primary key default public.waldo_new_id(),
  city_slug text not null references public.proximity_cities(slug) on delete cascade,
  issue_date date not null,
  period_start date not null,
  period_end date not null,
  headline text not null,
  intro text not null,
  items jsonb not null,
  model text,
  usage jsonb,
  created_date timestamptz not null default now(),
  unique (city_slug, issue_date)
);
create index on public.proximity_guides (city_slug, issue_date desc);

create table public.proximity_subscribers (
  id text primary key default public.waldo_new_id(),
  email text not null,
  city_slug text not null references public.proximity_cities(slug) on delete cascade,
  token text not null unique,
  ip text,
  created_date timestamptz not null default now(),
  confirm_sent_date timestamptz,
  confirmed_date timestamptz,
  unsubscribed_date timestamptz
);
create unique index on public.proximity_subscribers (lower(email), city_slug);
create index on public.proximity_subscribers (city_slug) where confirmed_date is not null and unsubscribed_date is null;
create index on public.proximity_subscribers (ip, created_date);

create table public.proximity_deliveries (
  guide_id text not null references public.proximity_guides(id) on delete cascade,
  subscriber_id text not null references public.proximity_subscribers(id) on delete cascade,
  sent_date timestamptz not null default now(),
  primary key (guide_id, subscriber_id)
);

alter table public.proximity_cities enable row level security;
alter table public.proximity_guides enable row level security;
alter table public.proximity_subscribers enable row level security;
alter table public.proximity_deliveries enable row level security;
grant select, insert, update, delete on
  public.proximity_cities, public.proximity_guides, public.proximity_subscribers, public.proximity_deliveries
to service_role;

-- Takes the generation lock for one city and the current issue. Returns false
-- when another run holds it (for less than 15 minutes), the issue already
-- exists, or this issue has failed three times.
create or replace function public.proximity_claim_generation(city text, issue date, force boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  claimed int;
begin
  if not force and exists (select 1 from proximity_guides g where g.city_slug = city and g.issue_date = issue) then
    return false;
  end if;
  update proximity_cities c
     set generating_since = now(),
         generation_attempts = case when c.generation_issue = issue then c.generation_attempts + 1 else 1 end,
         generation_issue = issue
   where c.slug = city
     and (c.generating_since is null or c.generating_since < now() - interval '15 minutes')
     and (force or c.generation_issue is distinct from issue or c.generation_attempts < 3);
  get diagnostics claimed = row_count;
  return claimed > 0;
end $$;
revoke all on function public.proximity_claim_generation(text, date, boolean) from public, anon, authenticated;
grant execute on function public.proximity_claim_generation(text, date, boolean) to service_role;

-- Cities that get a fresh guide every week: featured ones, ones with
-- newsletter subscribers, and ones someone looked up in the last 30 days.
create or replace view public.proximity_weekly_cities as
select c.*
  from public.proximity_cities c
 where c.featured
    or c.last_requested_date > now() - interval '30 days'
    or exists (select 1 from public.proximity_subscribers s
                where s.city_slug = c.slug and s.confirmed_date is not null and s.unsubscribed_date is null);
revoke all on public.proximity_weekly_cities from public, anon, authenticated;
grant select on public.proximity_weekly_cities to service_role;

-- Every 10 minutes, start writing up to two missing guides for the current
-- issue. Each call runs in its own edge function invocation.
create or replace function public.proximity_dispatch_generation() returns int
language plpgsql security definer set search_path = public as $$
declare
  issue date := public.proximity_issue_date();
  city record;
  started int := 0;
begin
  for city in
    select w.slug from public.proximity_weekly_cities w
     where not exists (select 1 from proximity_guides g where g.city_slug = w.slug and g.issue_date = issue)
       and (w.generating_since is null or w.generating_since < now() - interval '15 minutes')
       and (w.generation_issue is distinct from issue or w.generation_attempts < 3)
     order by w.featured desc, w.sort_order, w.slug
     limit 2
  loop
    perform public.waldo_call_function('proximityGenerate', jsonb_build_object('slug', city.slug));
    started := started + 1;
  end loop;
  return started;
end $$;
revoke all on function public.proximity_dispatch_generation() from public, anon, authenticated;

-- Lets proximityRequestCity start writing a new city's first issue in its own
-- function invocation (the lock in proximity_claim_generation stops duplicates).
create or replace function public.proximity_request_generation(city text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.waldo_call_function('proximityGenerate', jsonb_build_object('slug', city));
end $$;
revoke all on function public.proximity_request_generation(text) from public, anon, authenticated;
grant execute on function public.proximity_request_generation(text) to service_role;

select cron.schedule('proximity-generate', '*/10 * * * *', $$select public.proximity_dispatch_generation()$$);
-- Hourly: send each city's issue once it is Thursday 8am there (see proximitySend).
select cron.schedule('proximity-send', '5 * * * *', $$select public.waldo_call_function('proximitySend')$$);

-- Launch cities (featured: they get a guide every week from day one).
insert into public.proximity_cities (slug, name, region, country, country_code, lat, lng, timezone, featured, sort_order) values
  ('new-york',      'New York',      'New York',      'United States',  'US', 40.7128,  -74.0060, 'America/New_York',    true, 1),
  ('los-angeles',   'Los Angeles',   'California',    'United States',  'US', 34.0522, -118.2437, 'America/Los_Angeles', true, 2),
  ('miami',         'Miami',         'Florida',       'United States',  'US', 25.7617,  -80.1918, 'America/New_York',    true, 3),
  ('tel-aviv',      'Tel Aviv',      null,            'Israel',         'IL', 32.0853,   34.7818, 'Asia/Jerusalem',      true, 4),
  ('london',        'London',        'England',       'United Kingdom', 'GB', 51.5074,   -0.1278, 'Europe/London',       true, 5),
  ('munich',        'Munich',        'Bavaria',       'Germany',        'DE', 48.1351,   11.5820, 'Europe/Berlin',       true, 6),
  ('san-francisco', 'San Francisco', 'California',    'United States',  'US', 37.7749, -122.4194, 'America/Los_Angeles', true, 7),
  ('chicago',       'Chicago',       'Illinois',      'United States',  'US', 41.8781,  -87.6298, 'America/Chicago',     true, 8),
  ('austin',        'Austin',        'Texas',         'United States',  'US', 30.2672,  -97.7431, 'America/Chicago',     true, 9),
  ('berlin',        'Berlin',        null,            'Germany',        'DE', 52.5200,   13.4050, 'Europe/Berlin',       true, 10),
  ('paris',         'Paris',         null,            'France',         'FR', 48.8566,    2.3522, 'Europe/Paris',        true, 11),
  ('lisbon',        'Lisbon',        null,            'Portugal',       'PT', 38.7223,   -9.1393, 'Europe/Lisbon',       true, 12)
on conflict (slug) do nothing;
