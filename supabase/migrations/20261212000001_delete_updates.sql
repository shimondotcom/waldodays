-- Deleting a photo update. A deleted update stays in public.posts with
-- deleted_at set, so it keeps counting toward the daily send limit in
-- functions/sendPhotoUpdate (deleting and re-sending can't get around it),
-- but nobody sees it any more: not the sender (posts_select), not their
-- people or groups (waldo_feed), and the delivery report, nudges and "Send to
-- more people" treat it as gone. Emails that already went out can't be
-- recalled.
--
-- The browser deletes through waldo_delete_post; it can no longer delete rows
-- outright.

alter table public.posts add column deleted_at timestamptz;

drop policy posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated
  using ((created_by_id = public.waldo_uid() and deleted_at is null) or public.waldo_is_admin());

drop policy posts_delete on public.posts;
revoke delete on public.posts from authenticated;

create function public.waldo_delete_post(p_post_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  post public.posts;
begin
  select * into post from public.posts
   where id = p_post_id and created_by_id = public.waldo_uid() and deleted_at is null
   for update;
  if not found then
    raise exception 'Update not found' using errcode = 'P0002';
  end if;
  if post.status = 'sending' then
    raise exception 'This update is still sending. Try again in a moment.' using errcode = 'P0001';
  end if;
  update public.posts set deleted_at = now() where id = p_post_id;
  delete from public.post_groups where post_id = p_post_id;
end $$;

revoke all on function public.waldo_delete_post(text) from public, anon, authenticated;
grant execute on function public.waldo_delete_post(text) to authenticated;

-- waldo_feed as in 20261208000001_groups.sql, leaving out deleted updates.
create or replace function public.waldo_feed(p_before timestamptz default null, p_limit integer default 30, p_group_id text default null)
returns table (
  kind text,
  id text,
  caption text,
  images jsonb,
  created_date timestamptz,
  status text,
  is_mine boolean,
  audience jsonb,
  recipient_count integer,
  city text,
  state text,
  country text,
  start_date date,
  end_date date,
  sender_id text,
  sender_name text,
  sender_avatar text,
  groups jsonb
)
language sql stable security definer set search_path = public as $$
  with me as (
    select u.id, lower(u.email) as email from public.users u where u.auth_id = auth.uid()
  ),
  my_groups as (
    select m.group_id from public.group_members m, me
     where m.user_id = me.id and m.status = 'active'
       and (p_group_id is null or m.group_id = p_group_id)
  ),
  my_links as (
    select c.id, c.user_id
      from public.connections c, me
     where (c.connected_user_id = me.id or lower(c.connected_user_email) = me.email)
       and c.user_id <> me.id
  ),
  received_posts as (
    select distinct d.post_id
      from public.deliveries d
     where p_group_id is null
       and d.connection_id in (select id from my_links)
       and d.post_id is not null
       and d.kind = 'update'
  ),
  group_posts as (
    select distinct pg.post_id from public.post_groups pg where pg.group_id in (select group_id from my_groups)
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
     where ((p_group_id is null and p.created_by_id = me.id)
            or p.id in (select post_id from received_posts)
            or p.id in (select post_id from group_posts))
       and p.deleted_at is null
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
     where p_group_id is null
       and (e.created_by_id = me.id or e.created_by_id in (select user_id from my_links))
       and e.visibility <> 'private'
       and not e.needs_review
       and (p_before is null or e.created_date < p_before)
  ),
  page as (
    select * from items i
     order by i.created_date desc, i.id desc
     limit least(greatest(coalesce(p_limit, 30), 1), 100)
  )
  select i.kind, i.id, i.caption, i.images, i.created_date, i.status, i.is_mine,
         i.audience, i.recipient_count, i.city, i.state, i.country, i.start_date, i.end_date,
         i.owner_id,
         public.waldo_display_name(u),
         u.avatar,
         case when i.kind = 'post' then (
           select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'slug', g.slug, 'name', g.name, 'icon', g.icon) order by g.name), '[]'::jsonb)
             from public.post_groups pg
             join public.groups g on g.id = pg.group_id
            where pg.post_id = i.id
              and (i.is_mine or pg.group_id in (select m.group_id from public.group_members m, me where m.user_id = me.id and m.status = 'active'))
         ) else '[]'::jsonb end
    from page i
    left join public.users u on u.id = i.owner_id
   order by i.created_date desc, i.id desc;
$$;
