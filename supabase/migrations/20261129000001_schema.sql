-- Waldo schema (migrated from Base44).
-- Record IDs are text so the original Base44 IDs are preserved; tables reference
-- each other through those IDs (user_id, connection_id, location_event_id, ...).

create or replace function public.waldo_new_id() returns text
language sql volatile as $$
  select substr(replace(gen_random_uuid()::text, '-', ''), 1, 24)
$$;

-- ---------------------------------------------------------------------------
-- Users (app profile; linked to auth.users by auth_id, matched by email)
-- ---------------------------------------------------------------------------
create table public.users (
  id text primary key default public.waldo_new_id(),
  auth_id uuid unique references auth.users(id) on delete set null,
  email text not null,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  display_name text,
  avatar text,
  default_visibility text,
  username text unique,
  profile_id text unique,
  has_seen_tutorial boolean not null default false,
  onboarding_complete boolean not null default false,
  home_city text,
  home_state text,
  home_country text,
  home_country_code text,
  home_lat double precision,
  home_lng double precision,
  timezone text,
  notification_frequency text default 'instant' check (notification_frequency in ('instant', 'daily', 'weekly')),
  foursquare_access_token text,
  deleted boolean not null default false,
  disabled boolean,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create unique index users_email_lower_idx on public.users (lower(email));

-- ---------------------------------------------------------------------------
-- Helpers used by RLS policies and triggers
-- ---------------------------------------------------------------------------
create or replace function public.waldo_uid() returns text
language sql stable security definer set search_path = public as $$
  select id from public.users where auth_id = auth.uid()
$$;

create or replace function public.waldo_email() returns text
language sql stable security definer set search_path = public as $$
  select email from public.users where auth_id = auth.uid()
$$;

create or replace function public.waldo_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.users where auth_id = auth.uid()), false)
$$;

create or replace function public.waldo_touch() returns trigger
language plpgsql as $$
begin
  new.updated_date := now();
  return new;
end $$;

-- Fills created_by / created_by_id from the signed-in user (like Base44 did).
create or replace function public.waldo_stamp_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.created_by_id is null then
    new.created_by_id := public.waldo_uid();
  end if;
  if new.created_by is null then
    new.created_by := public.waldo_email();
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Entity tables
-- ---------------------------------------------------------------------------
create table public.connections (
  id text primary key default public.waldo_new_id(),
  user_id text not null,
  connected_user_id text,
  connected_user_email text,
  connected_user_name text,
  connected_user_avatar text,
  first_name text,
  last_name text,
  mobile_phone text,
  receives_sms_updates boolean not null default false,
  invited boolean not null default false,
  status text,
  unsubscribe_token text,
  visibility text not null default 'connections' check (visibility in ('public', 'connections', 'private')),
  home_city text,
  home_state text,
  home_country text,
  home_country_code text,
  home_lat double precision,
  home_lng double precision,
  home_base_status text check (home_base_status in ('pending', 'provided')),
  home_base_request_token text,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index on public.connections (user_id);
create index on public.connections (connected_user_id);
create index on public.connections (lower(connected_user_email));
create index on public.connections (unsubscribe_token);
create index on public.connections (home_base_request_token);

create table public.location_events (
  id text primary key default public.waldo_new_id(),
  city text not null,
  state text,
  state_code text,
  country text not null,
  country_code text,
  start_date date not null,
  end_date date not null,
  coordinates jsonb,
  is_precise boolean not null default false,
  visibility text not null default 'public' check (visibility in ('public', 'connections', 'private')),
  image_url text,
  images jsonb not null default '[]'::jsonb,
  description text,
  is_edited boolean not null default false,
  notification_sent boolean not null default false,
  notification_date date,
  reminder_sent boolean not null default false,
  reminder_pre_sent boolean not null default false,
  proximity_notified boolean not null default false,
  shared_with jsonb,
  source text default 'manual' check (source in ('manual', 'google_calendar')),
  calendar_event_id text,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index on public.location_events (created_by_id);
create index on public.location_events (created_by);
create index on public.location_events (start_date);
create index on public.location_events (end_date);

create table public.comments (
  id text primary key default public.waldo_new_id(),
  location_event_id text not null,
  text text not null,
  author_email text not null,
  author_name text,
  author_avatar text,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index on public.comments (location_event_id);

create table public.email_templates (
  id text primary key default public.waldo_new_id(),
  name text not null unique,
  subject text not null,
  body text not null,
  description text,
  variables jsonb,
  data jsonb,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table public.friend_locations (
  id text primary key default public.waldo_new_id(),
  connection_id text not null,
  requester_id text not null,
  requester_name text,
  friend_email text not null,
  friend_name text,
  city text,
  state text,
  country text,
  country_code text,
  lat double precision,
  lng double precision,
  expires_at date,
  duration_days double precision,
  status text not null default 'pending' check (status in ('pending', 'shared', 'expired')),
  request_token text,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table public.activities (
  id text primary key default public.waldo_new_id(),
  user_id text not null,
  type text not null check (type in ('location_requested', 'location_shared', 'email_opened')),
  friend_location_id text,
  connection_id text,
  friend_name text,
  friend_email text,
  location_city text,
  location_country text,
  metadata jsonb,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create table public.twitter_connections (
  id text primary key default public.waldo_new_id(),
  user_id text not null,
  user_email text not null,
  twitter_user_id text,
  twitter_username text,
  access_token text,
  access_token_secret text,
  auto_sync boolean not null default true,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index on public.twitter_connections (user_id);

create table public.waitlist (
  id text primary key default public.waldo_new_id(),
  email text not null,
  status text not null default 'pending' check (status in ('pending', 'invited')),
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- Triggers: updated_date on every table, creator stamp on entity tables
do $$
declare t text;
begin
  foreach t in array array['users','connections','location_events','comments','email_templates',
                           'friend_locations','activities','twitter_connections','waitlist'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.waldo_touch()', t || '_touch', t);
    if t <> 'users' then
      execute format('create trigger %I before insert on public.%I for each row execute function public.waldo_stamp_creator()', t || '_stamp', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Link sign-ins to existing Waldo users by (confirmed) email
-- ---------------------------------------------------------------------------
create or replace function public.waldo_link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Only link once the email address is verified (Google sign-in is verified
  -- immediately; email+password sign-up after the confirmation link).
  if new.email is null or new.email_confirmed_at is null then
    return new;
  end if;
  if exists (select 1 from public.users where auth_id = new.id) then
    return new;
  end if;

  update public.users
     set auth_id = new.id
   where lower(email) = lower(new.email)
     and auth_id is null;

  if not found then
    insert into public.users (auth_id, email, full_name, avatar)
    values (
      new.id,
      lower(new.email),
      coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
      new.raw_user_meta_data->>'avatar_url'
    )
    on conflict do nothing;
  end if;
  return new;
end $$;

create trigger waldo_on_auth_user
  after insert or update of email_confirmed_at, email on auth.users
  for each row execute function public.waldo_link_auth_user();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.connections enable row level security;
alter table public.location_events enable row level security;
alter table public.comments enable row level security;
alter table public.email_templates enable row level security;
alter table public.friend_locations enable row level security;
alter table public.activities enable row level security;
alter table public.twitter_connections enable row level security;
alter table public.waitlist enable row level security;

-- users: read yourself (admins read everyone); update only a few safe columns.
create policy users_select on public.users for select to authenticated
  using (auth_id = auth.uid() or public.waldo_is_admin());
create policy users_update on public.users for update to authenticated
  using (auth_id = auth.uid()) with check (auth_id = auth.uid());
revoke insert, update, delete on public.users from anon, authenticated;
grant update (profile_id, has_seen_tutorial, timezone, notification_frequency) on public.users to authenticated;

-- connections: owner has full access; admins can read all.
create policy connections_select on public.connections for select to authenticated
  using (user_id = public.waldo_uid() or public.waldo_is_admin());
create policy connections_insert on public.connections for insert to authenticated
  with check (user_id = public.waldo_uid());
create policy connections_update on public.connections for update to authenticated
  using (user_id = public.waldo_uid()) with check (user_id = public.waldo_uid());
create policy connections_delete on public.connections for delete to authenticated
  using (user_id = public.waldo_uid());

-- location_events: owner has full access; admins can read all.
create policy location_events_select on public.location_events for select to authenticated
  using (created_by_id = public.waldo_uid() or public.waldo_is_admin());
create policy location_events_insert on public.location_events for insert to authenticated
  with check (coalesce(created_by_id, public.waldo_uid()) = public.waldo_uid());
create policy location_events_update on public.location_events for update to authenticated
  using (created_by_id = public.waldo_uid()) with check (created_by_id = public.waldo_uid());
create policy location_events_delete on public.location_events for delete to authenticated
  using (created_by_id = public.waldo_uid());

-- comments: signed-in users can read; you can post/delete your own.
create policy comments_select on public.comments for select to authenticated using (true);
create policy comments_insert on public.comments for insert to authenticated
  with check (lower(author_email) = lower(public.waldo_email()));
create policy comments_delete on public.comments for delete to authenticated
  using (created_by_id = public.waldo_uid());

-- email_templates: readable when signed in; admins edit.
create policy email_templates_select on public.email_templates for select to authenticated using (true);
create policy email_templates_admin on public.email_templates for all to authenticated
  using (public.waldo_is_admin()) with check (public.waldo_is_admin());

-- twitter_connections: owner only.
create policy twitter_connections_owner on public.twitter_connections for all to authenticated
  using (user_id = public.waldo_uid()) with check (user_id = public.waldo_uid());

-- friend_locations / activities / waitlist: admins read; everything else is server-side.
create policy friend_locations_admin on public.friend_locations for select to authenticated using (public.waldo_is_admin());
create policy activities_admin on public.activities for select to authenticated using (public.waldo_is_admin());
create policy waitlist_admin on public.waitlist for select to authenticated using (public.waldo_is_admin());

-- Live updates on the Location page
alter publication supabase_realtime add table public.location_events;
