-- Groups are gone (Dec 2026): Waldo is a personal days tracker now.
-- Apply after the app and the sendPhotoUpdate / updateProfile functions that
-- no longer touch groups are deployed.

-- waldo_feed keeps its signature so older clients that still pass
-- p_group_id keep working; the argument is ignored and `groups` is always [].
create or replace function public.waldo_feed(
  p_before timestamptz default null,
  p_limit integer default 30,
  p_group_id text default null
)
returns table(kind text, id text, caption text, images jsonb, created_date timestamptz, status text,
              is_mine boolean, audience jsonb, recipient_count integer, city text, state text,
              country text, start_date date, end_date date, sender_id text, sender_name text,
              sender_avatar text, groups jsonb)
language sql stable security definer set search_path to 'public'
as $function$
  with me as (
    select u.id, lower(u.email) as email from public.users u where u.auth_id = auth.uid()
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
     where (e.created_by_id = me.id or e.created_by_id in (select user_id from my_links))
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
         '[]'::jsonb
    from page i
    left join public.users u on u.id = i.owner_id
   order by i.created_date desc, i.id desc;
$function$;

create or replace function public.waldo_delete_post(p_post_id text)
returns void
language plpgsql security definer set search_path to 'public'
as $function$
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
end $function$;

drop function if exists public.waldo_group_create(text, text, text, text, text, text);
drop function if exists public.waldo_group_delete(text);
drop function if exists public.waldo_group_get(text, text);
drop function if exists public.waldo_group_is_admin(text);
drop function if exists public.waldo_group_is_member(text);
drop function if exists public.waldo_group_join(text, text, text, boolean);
drop function if exists public.waldo_group_leave(text);
drop function if exists public.waldo_group_locations();
drop function if exists public.waldo_group_manage_member(text, text, text);
drop function if exists public.waldo_group_members(text);
drop function if exists public.waldo_group_membership(text);
drop function if exists public.waldo_group_remove_post(text, text);
drop function if exists public.waldo_group_reset_invite(text);
drop function if exists public.waldo_group_search(text, integer);
drop function if exists public.waldo_group_set_my_settings(text, boolean);
drop function if exists public.waldo_group_update(text, jsonb);
drop function if exists public.waldo_groups_forget_user(text);
drop function if exists public.waldo_my_groups();
drop function if exists public.waldo_user_group_ids(text);

-- Helpers tied to the tables (trigger function, row-type argument).
drop function if exists public.waldo_group_count_members() cascade;
drop function if exists public.waldo_group_json(public.groups);
drop function if exists public.waldo_group_slug(text, text);

drop table if exists public.post_groups cascade;
drop table if exists public.group_invites cascade;
drop table if exists public.group_members cascade;
drop table if exists public.groups cascade;
