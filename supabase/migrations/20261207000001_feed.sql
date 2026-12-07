-- Feed: photo updates and trips, yours and your connections', newest first.
--
-- posts and location_events stay readable only by their creator (see
-- 20261129000001_schema.sql and 20261203000001_photo_updates.sql). This
-- function decides what else you see, following the rules the emails use:
--
--   * Someone's photo update shows if it was addressed to you: there's a
--     delivery row for it on a connection that points at you. That follows the
--     audience the sender picked.
--   * Someone's trip shows if they have you as a connection and the trip isn't
--     private (the same people its trip emails, digests and the map go to).
--     Calendar trips waiting for review are private until shared.
--
-- "Points at you" means by user id, or by your email for people who added you
-- before you signed up. Remove someone and their updates leave your feed.
--
-- Your own trips show unless they're private or waiting for review, so the
-- feed is what you've shared.
--
-- Returns newest first (by when it was posted), p_limit at a time; pass the
-- last row's created_date as p_before for the next page. Audience details are
-- only returned for your own items; senders are shown by name and avatar,
-- never by email. Trip coordinates aren't returned.

drop function if exists public.waldo_feed(timestamptz, integer);

create function public.waldo_feed(p_before timestamptz default null, p_limit integer default 30)
returns table (
  kind text,              -- 'post' or 'trip'
  id text,
  caption text,           -- post caption, or trip description
  images jsonb,
  created_date timestamptz,
  status text,            -- posts: 'sending' / 'sent'
  is_mine boolean,
  audience jsonb,         -- your posts only
  recipient_count integer, -- your posts only
  city text,              -- trips only, through end_date
  state text,
  country text,
  start_date date,
  end_date date,
  sender_id text,
  sender_name text,
  sender_avatar text
)
language sql stable security definer set search_path = public as $$
  with me as (
    select u.id, lower(u.email) as email from public.users u where u.auth_id = auth.uid()
  ),
  -- Connections other people have made to you.
  my_links as (
    select c.id, c.user_id
      from public.connections c, me
     where (c.connected_user_id = me.id or lower(c.connected_user_email) = me.email)
       and c.user_id <> me.id
  ),
  received_posts as (
    select distinct d.post_id
      from public.deliveries d
     where d.connection_id in (select id from my_links)
       and d.post_id is not null
       and d.kind = 'update'
  ),
  items as (
    select 'post'::text as kind, p.id, p.caption, p.images, p.created_date, p.status,
           p.created_by_id = me.id as is_mine,
           case when p.created_by_id = me.id then p.audience end as audience,
           case when p.created_by_id = me.id then p.recipient_count end as recipient_count,
           null::text as city, null::text as state, null::text as country,
           null::date as start_date, null::date as end_date,
           p.created_by_id as owner_id
      from public.posts p, me
     where (p.created_by_id = me.id or p.id in (select post_id from received_posts))
       and (p_before is null or p.created_date < p_before)
    union all
    select 'trip', e.id, e.description,
           case when jsonb_array_length(coalesce(e.images, '[]'::jsonb)) > 0 then e.images
                when e.image_url is not null then jsonb_build_array(e.image_url)
                else '[]'::jsonb end,
           e.created_date, null, e.created_by_id = me.id, null, null,
           e.city, e.state, e.country, e.start_date, e.end_date,
           e.created_by_id
      from public.location_events e, me
     where (e.created_by_id = me.id or e.created_by_id in (select user_id from my_links))
       and e.visibility <> 'private'
       and not e.needs_review
       and (p_before is null or e.created_date < p_before)
  )
  select i.kind, i.id, i.caption, i.images, i.created_date, i.status, i.is_mine,
         i.audience, i.recipient_count, i.city, i.state, i.country, i.start_date, i.end_date,
         i.owner_id,
         coalesce(nullif(trim(u.display_name), ''), nullif(trim(u.full_name), ''), split_part(u.email, '@', 1)),
         u.avatar
    from items i
    left join public.users u on u.id = i.owner_id
   order by i.created_date desc, i.id desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
revoke all on function public.waldo_feed(timestamptz, integer) from public, anon;
grant execute on function public.waldo_feed(timestamptz, integer) to authenticated;
