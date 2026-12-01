-- Proximity covers a fixed list of cities. Visitors can't create new ones any
-- more; they request them here (optionally leaving an email so we can tell
-- them when it launches), and we add the most-requested cities by hand:
--
--   select city_key, min(label) as city, count(*) as requests, count(email) as emails
--     from public.proximity_city_requests group by city_key order by requests desc;
--
-- To launch one, insert it into proximity_cities with featured = true.

create table public.proximity_city_requests (
  id text primary key default public.waldo_new_id(),
  query text not null,            -- what the visitor typed
  label text not null,            -- canonical "City, Country" when the geocoder knew it
  city_key text not null,         -- slug used to group requests for the same city
  email text,
  ip text,
  created_date timestamptz not null default now(),
  notified_date timestamptz       -- set when we email them that the city launched
);
create index on public.proximity_city_requests (city_key);
create index on public.proximity_city_requests (ip, created_date);

alter table public.proximity_city_requests enable row level security;
grant select, insert, update, delete on public.proximity_city_requests to service_role;

-- No longer used: requests don't start generation.
drop function if exists public.proximity_request_generation(text);
