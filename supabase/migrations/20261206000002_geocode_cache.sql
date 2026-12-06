-- Meeting addresses make the calendar sync look up many more places. Each
-- answer is kept here so a place is sent to Mapbox once, not every two hours.
-- The key is a SHA-256 hash of the query, never the address itself, and the
-- value is only the city it's in (coordinates rounded to about 1 km).
create table public.geocode_cache (
  query_hash text primary key,
  place jsonb,
  created_date timestamptz not null default now()
);
alter table public.geocode_cache enable row level security;
-- No policies: service role only.
revoke all on public.geocode_cache from anon, authenticated;
grant select, insert, update, delete on public.geocode_cache to service_role;
