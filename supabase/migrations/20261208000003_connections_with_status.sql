-- Everything getConnectionsWithStatus needs, in one call for the signed-in
-- user (the People list on the Connections tab), instead of five round trips
-- (session, user row, outgoing + incoming connections, then users + trips).
--
-- Security definer, so it returns only what the edge function used:
--   outgoing  the caller's own connections (whole rows)
--   incoming  who added the caller (id, user_id)
--   users     name, email, avatar and home base of those Waldo users
--   events    each one's latest current trip, not private
-- Null when signed out.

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
  linked as (
    select connected_user_id as id from outgoing where connected_user_id is not null
    union
    select user_id from incoming where user_id is not null
  ),
  linked_users as (
    select u.id, u.email, u.full_name, u.avatar,
           u.home_city, u.home_state, u.home_country, u.home_lat, u.home_lng
      from public.users u join linked l on l.id = u.id
  ),
  -- The most recently started current trip per user (as the function did).
  events as (
    select distinct on (e.created_by_id)
           e.created_by_id, e.city, e.state, e.country, e.coordinates, e.start_date
      from public.location_events e join linked l on l.id = e.created_by_id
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
