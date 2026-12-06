-- Numbers for the admin dashboard's Growth panel (src/components/admin/GrowthPanel.jsx).
-- One call, admins only. The loop it measures: someone shares an update ->
-- their people get an email -> they open it -> some sign up -> they share too.
--   select public.waldo_admin_growth(30);
create or replace function public.waldo_admin_growth(days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(days, 365)));
  result jsonb;
begin
  if not public.waldo_is_admin() then
    raise exception 'Not allowed';
  end if;

  with
  live_users as (select * from public.users where not coalesce(deleted, false)),
  post_deliveries as (select * from public.deliveries where created_date >= since),
  recipients as (
    select lower(recipient_email) email, min(created_date) first_sent, bool_or(opened_at is not null) opened
    from public.deliveries group by 1
  )
  select jsonb_build_object(
    'days', days,
    'signups', jsonb_build_object(
      -- Sign-up attempts include addresses typed by bots; confirmed ones clicked the link.
      'attempts', (select count(*) from auth.users where created_at >= since),
      'confirmed', (select count(*) from auth.users where created_at >= since and email_confirmed_at is not null),
      'unconfirmed_total', (select count(*) from auth.users where email_confirmed_at is null),
      'opened_app', (select count(*) from live_users where created_date >= since and timezone is not null),
      'shared_first_update', (select count(*) from live_users u where u.created_date >= since
                               and exists (select 1 from public.posts p where p.created_by_id = u.id))
    ),
    'users', jsonb_build_object(
      'total', (select count(*) from live_users),
      'opened_app', (select count(*) from live_users where timezone is not null),
      'with_people', (select count(distinct user_id) from public.connections),
      'posted_ever', (select count(distinct created_by_id) from public.posts),
      'posted_in_period', (select count(distinct created_by_id) from public.posts where created_date >= since),
      'posted_last_7d', (select count(distinct created_by_id) from public.posts where created_date >= now() - interval '7 days'),
      'calendar_connected', (select count(*) from public.calendar_connections where status = 'active'),
      'plus', (select count(*) from live_users where plan = 'plus')
    ),
    'loop', jsonb_build_object(
      'posts', (select count(*) from public.posts where created_date >= since),
      'emails', (select count(*) from post_deliveries),
      'delivered', (select count(*) from post_deliveries where status in ('delivered', 'opened', 'clicked') or delivered_at is not null),
      'opened', (select count(*) from post_deliveries where opened_at is not null),
      'clicked', (select count(*) from post_deliveries where clicked_at is not null),
      'bounced', (select count(*) from post_deliveries where bounced_at is not null or status = 'bounced'),
      'complained', (select count(*) from post_deliveries where complained_at is not null),
      'unique_recipients', (select count(distinct lower(recipient_email)) from post_deliveries),
      -- People who got an update from someone and later made their own account.
      'recipients_who_joined', (select count(*) from recipients r join live_users u on lower(u.email) = r.email
                                 where u.created_date > r.first_sent),
      'joined_and_posted', (select count(*) from recipients r join live_users u on lower(u.email) = r.email
                             where u.created_date > r.first_sent
                               and exists (select 1 from public.posts p where p.created_by_id = u.id))
    ),
    'network', jsonb_build_object(
      'connections', (select count(*) from public.connections),
      'connections_on_waldo', (select count(*) from public.connections where connected_user_id is not null),
      'added_in_period', (select count(*) from public.connections where created_date >= since),
      'bad_addresses', (select count(*) from public.connections where email_status in ('bounced', 'complained')),
      'imported_contacts', (select count(*) from public.saved_contacts),
      'imported_not_added', (select count(*) from public.saved_contacts s where not exists (
        select 1 from public.connections c where c.user_id = s.user_id and lower(c.connected_user_email) = s.email_key))
    ),
    'proximity', jsonb_build_object(
      'active', (select count(*) from public.proximity_subscribers where confirmed_date is not null and unsubscribed_date is null),
      'pending', (select count(*) from public.proximity_subscribers where confirmed_date is null),
      'unsubscribed', (select count(*) from public.proximity_subscribers where unsubscribed_date is not null),
      'new_in_period', (select count(*) from public.proximity_subscribers where confirmed_date >= since),
      'city_requests', (select count(*) from public.proximity_city_requests),
      'cities_with_guides', (select count(*) from public.proximity_cities where featured),
      'by_city', coalesce((select jsonb_agg(c order by c.active desc, c.pending desc) from (
         select city_slug as city,
                count(*) filter (where confirmed_date is not null and unsubscribed_date is null) active,
                count(*) filter (where confirmed_date is null) pending
         from public.proximity_subscribers group by 1) c), '[]'::jsonb)
    ),
    'daily', coalesce((select jsonb_agg(d order by d.day) from (
       select g::date as day,
              (select count(*) from auth.users a where a.created_at::date = g::date) signup_attempts,
              (select count(*) from auth.users a where a.created_at::date = g::date and a.email_confirmed_at is not null) signups,
              (select count(*) from public.posts p where p.created_date::date = g::date) posts,
              (select count(*) from public.deliveries x where x.created_date::date = g::date) emails,
              (select count(*) from public.deliveries x where x.created_date::date = g::date and x.opened_at is not null) opened
       from generate_series(since::date, now()::date, interval '1 day') g) d), '[]'::jsonb),
    'senders', coalesce((select jsonb_agg(s order by s.emails desc) from (
       select coalesce(nullif(u.display_name, ''), u.full_name, u.email) as name,
              (select count(*) from public.posts p where p.created_by_id = u.id) posts,
              (select count(*) from public.connections c where c.user_id = u.id) people,
              (select count(*) from public.deliveries x where x.sender_user_id = u.id and x.created_date >= since) emails,
              (select count(*) from public.deliveries x where x.sender_user_id = u.id and x.created_date >= since and x.opened_at is not null) opened,
              (select max(p.created_date) from public.posts p where p.created_by_id = u.id) last_post
       from live_users u
       where exists (select 1 from public.connections c where c.user_id = u.id)
       limit 50) s), '[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function public.waldo_admin_growth(int) from public, anon;
grant execute on function public.waldo_admin_growth(int) to authenticated;
