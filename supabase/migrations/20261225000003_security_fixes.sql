-- Security fixes from the December 2026 check.
--
-- "Signed in" below means auth.uid() is set: a request made with a person's own
-- session (the website, the app, or a direct API call). Edge functions using
-- the service role, scheduled jobs and the SQL editor have none and are trusted.

-- 1. Who made a row can't be claimed by the browser. created_by (an email
--    address) used to be taken from the request, and the public profile looks
--    trips up by their owner, so someone could add a trip to another person.
create or replace function public.waldo_stamp_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.created_by_id := public.waldo_uid();
    new.created_by := public.waldo_email();
  end if;
  return new;
end $$;

create or replace function public.waldo_keep_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.created_by_id := old.created_by_id;
    new.created_by := old.created_by;
  end if;
  return new;
end $$;
revoke all on function public.waldo_keep_creator() from public, anon, authenticated;

drop trigger if exists location_events_keep_creator on public.location_events;
create trigger location_events_keep_creator before update on public.location_events
  for each row execute function public.waldo_keep_creator();
drop trigger if exists connections_keep_creator on public.connections;
create trigger connections_keep_creator before update on public.connections
  for each row execute function public.waldo_keep_creator();

-- 2. Which Waldo account a connection points to always follows from its email
--    address (as inviteUser does); it can't be set to somebody else's id.
create or replace function public.waldo_link_connection() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.connected_user_id := (
      select u.id from public.users u
       where lower(u.email) = lower(btrim(new.connected_user_email)) and not u.deleted
    );
  end if;
  return new;
end $$;
revoke all on function public.waldo_link_connection() from public, anon, authenticated;

drop trigger if exists connections_link on public.connections;
create trigger connections_link before insert or update on public.connections
  for each row execute function public.waldo_link_connection();

-- 3. The People list. Adding someone shares your location with them, not theirs
--    with you, so their email, home base and trip are only returned when they
--    added you. For people you added, just the name and photo. The edge function
--    already filtered this for the page, but this can be called directly.
create or replace function public.waldo_connections_with_status()
returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (
    select public.waldo_uid() as id
  ),
  outgoing as (
    select c.* from public.connections c, me where c.user_id = me.id
  ),
  incoming as (
    select c.id, c.user_id from public.connections c, me where c.connected_user_id = me.id
  ),
  sharers as (
    select distinct user_id as id from incoming where user_id is not null
  ),
  linked as (
    select connected_user_id as id from outgoing where connected_user_id is not null
    union
    select id from sharers
  ),
  linked_users as (
    select u.id, u.full_name, u.avatar,
           case when s.id is not null then u.email end as email,
           case when s.id is not null then u.home_city end as home_city,
           case when s.id is not null then u.home_state end as home_state,
           case when s.id is not null then u.home_country end as home_country,
           case when s.id is not null then u.home_lat end as home_lat,
           case when s.id is not null then u.home_lng end as home_lng
      from public.users u
      join linked l on l.id = u.id
      left join sharers s on s.id = u.id
  ),
  -- The most recently started current trip per person sharing with you.
  events as (
    select distinct on (e.created_by_id)
           e.created_by_id, e.city, e.state, e.country, e.coordinates, e.start_date
      from public.location_events e join sharers s on s.id = e.created_by_id
     where e.end_date >= (now() at time zone 'utc')::date
       and e.visibility <> 'private'
     order by e.created_by_id, e.start_date desc nulls last, e.id
  )
  select case when (select id from me) is null then null else jsonb_build_object(
    'outgoing', coalesce((select jsonb_agg(to_jsonb(o) order by o.id) from outgoing o), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from incoming i), '[]'::jsonb),
    'users',    coalesce((select jsonb_agg(to_jsonb(u)) from linked_users u), '[]'::jsonb),
    'events',   coalesce((select jsonb_agg(to_jsonb(e)) from events e), '[]'::jsonb)
  ) end
$$;

revoke all on function public.waldo_connections_with_status() from public, anon;
grant execute on function public.waldo_connections_with_status() to authenticated;
