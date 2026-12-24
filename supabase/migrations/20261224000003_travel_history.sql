-- Travel history on the public profile (Dec 2026): stamps for the countries and
-- US states someone has stayed in. Off for everyone until they turn it on from
-- their own profile page.
--
--   users.travel_history_public: whether anyone with the profile link sees it.
--   users.travel_history_hidden: places left out of it, as country codes ('DE')
--     and US states ('US-VT').
alter table public.users
  add column if not exists travel_history_public boolean not null default false,
  add column if not exists travel_history_hidden text[] not null default '{}';

grant update (travel_history_public, travel_history_hidden) on public.users to authenticated;
