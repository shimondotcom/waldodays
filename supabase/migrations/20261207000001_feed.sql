-- Feed: the photo updates you sent, plus the ones your connections sent you.
--
-- posts stays readable only by its creator (see 20261203000001_photo_updates.sql).
-- Someone else's post shows in your feed only if it was addressed to you:
-- there's a delivery row for it on a connection that points at you (by user
-- id, or by your email for people who added you before you signed up). That
-- follows the audience the sender picked, and a post stops showing once the
-- sender removes you from their connections.
--
-- Returns newest first, p_limit at a time; pass the last row's created_date
-- as p_before for the next page. Audience and delivery details are only
-- returned for your own posts; senders are shown by name and avatar, never
-- by email.

create or replace function public.waldo_feed(p_before timestamptz default null, p_limit integer default 30)
returns table (
  id text,
  caption text,
  images jsonb,
  created_date timestamptz,
  status text,
  is_mine boolean,
  audience jsonb,
  recipient_count integer,
  sender_id text,
  sender_name text,
  sender_avatar text
)
language sql stable security definer set search_path = public as $$
  with me as (
    select u.id, lower(u.email) as email from public.users u where u.auth_id = auth.uid()
  ),
  my_links as (
    select c.id
      from public.connections c, me
     where c.connected_user_id = me.id
        or lower(c.connected_user_email) = me.email
  ),
  received as (
    select distinct d.post_id
      from public.deliveries d, me
     where d.connection_id in (select id from my_links)
       and d.post_id is not null
       and d.kind = 'update'
       and d.sender_user_id <> me.id
  )
  select p.id,
         p.caption,
         p.images,
         p.created_date,
         p.status,
         p.created_by_id = me.id,
         case when p.created_by_id = me.id then p.audience end,
         case when p.created_by_id = me.id then p.recipient_count end,
         p.created_by_id,
         coalesce(nullif(trim(u.display_name), ''), nullif(trim(u.full_name), ''), split_part(u.email, '@', 1)),
         u.avatar
    from public.posts p
    join me on true
    left join public.users u on u.id = p.created_by_id
   where (p.created_by_id = me.id or p.id in (select post_id from received))
     and (p_before is null or p.created_date < p_before)
   order by p.created_date desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
revoke all on function public.waldo_feed(timestamptz, integer) from public, anon;
grant execute on function public.waldo_feed(timestamptz, integer) to authenticated;
