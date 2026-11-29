-- Double opt-in for "follow this traveler" on public profiles.
-- A request is stored here and a confirmation email is sent; the follower is only
-- added (as a connection) after they click the link. Also used for rate limiting.
-- Server-side only: row level security is on and there are no policies.

create table public.follow_requests (
  id text primary key default public.waldo_new_id(),
  owner_id text not null,
  email text not null,
  token text not null unique,
  ip text,
  created_date timestamptz not null default now(),
  confirmed_date timestamptz
);
create index on public.follow_requests (lower(email), created_date);
create index on public.follow_requests (ip, created_date);
create index on public.follow_requests (owner_id, created_date);

alter table public.follow_requests enable row level security;
grant select, insert, update, delete on public.follow_requests to service_role;
