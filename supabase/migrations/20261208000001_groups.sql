-- Groups: communities on Waldo (a school class, a team, a club) whose members
-- share updates with each other without having to add each other one by one.
--
--   * Anyone can create a group and becomes its first admin. Admins edit it,
--     invite people, approve requests, remove members and make other admins.
--   * visibility: 'public' groups show up when people search for groups;
--     'unlisted' ones are only reachable through their link.
--   * join_policy: 'open' lets anyone with the link join straight away;
--     'request' means an admin approves each request. Either way, the group's
--     invite link (invite_code) and email invites (group_invites) let people
--     in without waiting, so "invite only" is unlisted + request + invites.
--   * Every group has a public page at /g/<slug> showing its name, icon,
--     description and member count, so a link can be sent to anyone.
--   * A photo update can be posted to groups you're in (post_groups), on top
--     of or instead of emailing your people. Group posts show in members'
--     Updates feed and on the group page; they aren't emailed to members.
--   * Members choose per group whether fellow members see them on the map
--     (share_location, off unless they turn it on). They see the city only:
--     a current trip that isn't private or connections-only, else home city.
--
-- The browser reads and writes groups only through the functions below
-- (security definer, checking who's asking), never the tables directly.

create table public.groups (
  id text primary key default public.waldo_new_id(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text check (char_length(description) <= 1000),
  icon text,
  category text not null default 'community'
    check (category in ('school', 'family', 'friends', 'team', 'sports', 'fan_club', 'religious', 'work', 'social', 'community', 'other')),
  visibility text not null default 'public' check (visibility in ('public', 'unlisted')),
  join_policy text not null default 'request' check (join_policy in ('open', 'request')),
  invite_code text not null default replace(gen_random_uuid()::text, '-', ''),
  member_count integer not null default 0,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index groups_public_idx on public.groups (member_count desc) where visibility = 'public';

create trigger groups_touch before update on public.groups
  for each row execute function public.waldo_touch();

create table public.group_members (
  id text primary key default public.waldo_new_id(),
  group_id text not null references public.groups(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  -- requested: waiting for an admin; blocked: removed by an admin and can't
  -- join or ask again.
  status text not null default 'active' check (status in ('active', 'requested', 'blocked')),
  share_location boolean not null default false,
  message text check (char_length(message) <= 500), -- note sent with a request
  invited_by_id text,
  request_notified_at timestamptz,  -- admins emailed about this request
  approval_notified_at timestamptz, -- member emailed that they're in
  joined_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  unique (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id, status);
create index group_members_group_idx on public.group_members (group_id, status);

create trigger group_members_touch before update on public.group_members
  for each row execute function public.waldo_touch();

-- Email invites sent by admins. The token in the email lets that person in
-- without approval, once.
create table public.group_invites (
  id text primary key default public.waldo_new_id(),
  group_id text not null references public.groups(id) on delete cascade,
  email text not null,
  note text check (char_length(note) <= 500),
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  invited_by_id text,
  accepted_at timestamptz,
  created_date timestamptz not null default now()
);
create index group_invites_group_idx on public.group_invites (group_id, created_date desc);
create index group_invites_email_idx on public.group_invites (lower(email));

create table public.post_groups (
  post_id text not null references public.posts(id) on delete cascade,
  group_id text not null references public.groups(id) on delete cascade,
  created_date timestamptz not null default now(),
  primary key (post_id, group_id)
);
create index post_groups_group_idx on public.post_groups (group_id, created_date desc);

-- Only the functions below and the service role touch these tables.
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.post_groups enable row level security;
revoke all on public.groups, public.group_members, public.group_invites, public.post_groups from anon, authenticated;
grant select, insert, update, delete on public.groups, public.group_members, public.group_invites, public.post_groups to service_role;

-- member_count follows active members.
create or replace function public.waldo_group_count_members() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  gid text := coalesce(new.group_id, old.group_id);
begin
  update public.groups g
     set member_count = (select count(*) from public.group_members m where m.group_id = gid and m.status = 'active')
   where g.id = gid;
  if tg_op = 'UPDATE' and old.group_id <> new.group_id then
    update public.groups g
       set member_count = (select count(*) from public.group_members m where m.group_id = old.group_id and m.status = 'active')
     where g.id = old.group_id;
  end if;
  return null;
end $$;

create trigger group_members_count after insert or update of status, group_id or delete on public.group_members
  for each row execute function public.waldo_group_count_members();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- The signed-in user's membership row in a group (null if none).
create or replace function public.waldo_group_membership(p_group_id text)
returns public.group_members
language sql stable security definer set search_path = public as $$
  select m.* from public.group_members m
   where m.group_id = p_group_id and m.user_id = public.waldo_uid()
$$;

create or replace function public.waldo_group_is_admin(p_group_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members m
     where m.group_id = p_group_id and m.user_id = public.waldo_uid()
       and m.role = 'admin' and m.status = 'active'
  )
$$;

create or replace function public.waldo_group_is_member(p_group_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members m
     where m.group_id = p_group_id and m.user_id = public.waldo_uid() and m.status = 'active'
  )
$$;

-- Group ids of a user's active memberships.
create or replace function public.waldo_user_group_ids(p_user_id text) returns setof text
language sql stable security definer set search_path = public as $$
  select m.group_id from public.group_members m where m.user_id = p_user_id and m.status = 'active'
$$;

-- "UVA Class of '26!" -> "uva-class-of-26", made unique with a short suffix.
create or replace function public.waldo_group_slug(p_name text, p_except text default null) returns text
language plpgsql volatile set search_path = public as $$
declare
  base text;
  candidate text;
begin
  base := trim(both '-' from regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g'));
  base := trim(both '-' from left(base, 48));
  if char_length(base) < 3 then base := 'group' || case when base = '' then '' else '-' || base end; end if;
  candidate := base;
  while exists (select 1 from public.groups where slug = candidate and id is distinct from p_except) loop
    candidate := base || '-' || substr(md5(random()::text), 1, 4);
  end loop;
  return candidate;
end $$;

create or replace function public.waldo_display_name(u public.users) returns text
language sql immutable as $$
  select coalesce(nullif(trim(u.display_name), ''), nullif(trim(u.full_name), ''), split_part(u.email, '@', 1))
$$;

-- What the group page and lists show about a group, for the signed-in user
-- (or a signed-out visitor). Admins also get the invite code and how many
-- requests are waiting.
create or replace function public.waldo_group_json(g public.groups) returns jsonb
language sql stable security definer set search_path = public as $$
  with mine as (
    select m.* from public.group_members m where m.group_id = g.id and m.user_id = public.waldo_uid()
  )
  select jsonb_build_object(
    'id', g.id,
    'slug', g.slug,
    'name', g.name,
    'description', g.description,
    'icon', g.icon,
    'category', g.category,
    'visibility', g.visibility,
    'join_policy', g.join_policy,
    'member_count', g.member_count,
    'created_date', g.created_date,
    'my_role', (select case when status = 'active' then role end from mine),
    'my_status', (select case when status = 'blocked' then null else status end from mine),
    'share_location', (select share_location from mine),
    'invite_code', case when (select role = 'admin' and status = 'active' from mine) then g.invite_code end,
    'pending_count', case when (select role = 'admin' and status = 'active' from mine)
      then (select count(*) from public.group_members r where r.group_id = g.id and r.status = 'requested') end
  )
$$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

-- A group by slug (or id, for old links), for its page. Works signed out.
-- With p_invite, also says whether that invite link/token is valid, so the
-- page can offer "Join" instead of "Request to join".
create or replace function public.waldo_group_get(p_slug text, p_invite text default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  g public.groups;
  out jsonb;
  me_email text := lower(public.waldo_email());
begin
  select * into g from public.groups where slug = lower(p_slug) or id = p_slug limit 1;
  if g.id is null then return null; end if;
  out := public.waldo_group_json(g);
  out := out || jsonb_build_object(
    'invite_valid', p_invite is not null and (
      p_invite = g.invite_code
      or exists (select 1 from public.group_invites i where i.group_id = g.id and i.token = p_invite and i.accepted_at is null)
    ),
    'invited', me_email is not null and exists (
      select 1 from public.group_invites i where i.group_id = g.id and lower(i.email) = me_email and i.accepted_at is null
    )
  );
  return out;
end $$;

-- The signed-in user's groups (active and requested), newest activity first.
create or replace function public.waldo_my_groups() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.waldo_group_json(g) order by m.status, g.name), '[]'::jsonb)
    from public.group_members m
    join public.groups g on g.id = m.group_id
   where m.user_id = public.waldo_uid() and m.status in ('active', 'requested')
$$;

-- Public groups whose name or description matches, biggest first.
create or replace function public.waldo_group_search(p_query text default '', p_limit integer default 30) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.waldo_group_json(g) order by g.member_count desc, g.name), '[]'::jsonb)
    from (
      select * from public.groups g
       where g.visibility = 'public'
         and (coalesce(trim(p_query), '') = ''
              or g.name ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%'
              or g.description ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%')
       order by g.member_count desc, g.name
       limit least(greatest(coalesce(p_limit, 30), 1), 60)
    ) g
$$;

-- Members of a group, for its members. Admins also see requests and the
-- people they've blocked. Names and avatars only, never emails.
create or replace function public.waldo_group_members(p_group_id text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  is_admin boolean := public.waldo_group_is_admin(p_group_id);
begin
  if not public.waldo_group_is_member(p_group_id) then
    raise exception 'Only members can see who''s in this group' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'user_id', u.id,
             'name', public.waldo_display_name(u),
             'avatar', u.avatar,
             'role', m.role,
             'status', m.status,
             'message', case when is_admin then m.message end,
             'is_me', u.id = public.waldo_uid(),
             'joined_at', m.joined_at,
             'requested_at', case when m.status = 'requested' then m.created_date end
           ) order by m.status, m.role, lower(public.waldo_display_name(u)))
      from public.group_members m
      join public.users u on u.id = m.user_id
     where m.group_id = p_group_id
       and (m.status = 'active' or is_admin)
       and not u.deleted
  ), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- Creating and editing (admins)
-- ---------------------------------------------------------------------------

create or replace function public.waldo_group_create(
  p_name text,
  p_description text default null,
  p_icon text default null,
  p_category text default 'community',
  p_visibility text default 'public',
  p_join_policy text default 'request'
) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  me text := public.waldo_uid();
  g public.groups;
begin
  if me is null then raise exception 'Sign in to create a group' using errcode = '42501'; end if;
  if (select count(*) from public.groups where created_by_id = me and created_date > now() - interval '1 day') >= 10 then
    raise exception 'You can create up to 10 groups a day' using errcode = '54000';
  end if;
  insert into public.groups (slug, name, description, icon, category, visibility, join_policy, created_by_id)
  values (public.waldo_group_slug(p_name), trim(p_name), nullif(trim(p_description), ''), nullif(trim(p_icon), ''),
          coalesce(p_category, 'community'), coalesce(p_visibility, 'public'), coalesce(p_join_policy, 'request'), me)
  returning * into g;
  insert into public.group_members (group_id, user_id, role, status, joined_at)
  values (g.id, me, 'admin', 'active', now());
  select * into g from public.groups where id = g.id;
  return public.waldo_group_json(g);
end $$;

-- p_patch may hold name, description, icon, category, visibility,
-- join_policy and slug; other keys are ignored.
create or replace function public.waldo_group_update(p_group_id text, p_patch jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  g public.groups;
  new_slug text;
begin
  if not public.waldo_group_is_admin(p_group_id) then
    raise exception 'Only admins can change this group' using errcode = '42501';
  end if;
  if p_patch ? 'slug' then
    new_slug := trim(both '-' from regexp_replace(lower(coalesce(p_patch->>'slug', '')), '[^a-z0-9]+', '-', 'g'));
    if new_slug !~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$' then
      raise exception 'The link name needs 3 to 60 letters, numbers or dashes' using errcode = '22023';
    end if;
    if exists (select 1 from public.groups where slug = new_slug and id <> p_group_id) then
      raise exception 'That link name is taken' using errcode = '23505';
    end if;
  end if;
  update public.groups set
    name = case when p_patch ? 'name' then trim(p_patch->>'name') else name end,
    description = case when p_patch ? 'description' then nullif(trim(p_patch->>'description'), '') else description end,
    icon = case when p_patch ? 'icon' then nullif(trim(p_patch->>'icon'), '') else icon end,
    category = case when p_patch ? 'category' then p_patch->>'category' else category end,
    visibility = case when p_patch ? 'visibility' then p_patch->>'visibility' else visibility end,
    join_policy = case when p_patch ? 'join_policy' then p_patch->>'join_policy' else join_policy end,
    slug = coalesce(new_slug, slug)
  where id = p_group_id
  returning * into g;
  return public.waldo_group_json(g);
end $$;

-- A new invite link; the old one stops working.
create or replace function public.waldo_group_reset_invite(p_group_id text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  code text;
begin
  if not public.waldo_group_is_admin(p_group_id) then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  update public.groups set invite_code = replace(gen_random_uuid()::text, '-', '')
   where id = p_group_id returning invite_code into code;
  return code;
end $$;

create or replace function public.waldo_group_delete(p_group_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.waldo_group_is_admin(p_group_id) then
    raise exception 'Only admins can delete this group' using errcode = '42501';
  end if;
  delete from public.groups where id = p_group_id;
end $$;

-- ---------------------------------------------------------------------------
-- Joining and leaving
-- ---------------------------------------------------------------------------

-- Joins (open group, valid invite link or email invite) or asks to join.
-- Returns the group as the user now sees it; my_status says which happened.
create or replace function public.waldo_group_join(
  p_group_id text,
  p_invite text default null,
  p_message text default null,
  p_share_location boolean default false
) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  me text := public.waldo_uid();
  me_email text := lower(public.waldo_email());
  g public.groups;
  existing public.group_members;
  invite_id text;
  let_in boolean;
begin
  if me is null then raise exception 'Sign in to join' using errcode = '42501'; end if;
  select * into g from public.groups where id = p_group_id;
  if g.id is null then raise exception 'This group doesn''t exist any more' using errcode = 'P0002'; end if;
  select * into existing from public.group_members where group_id = g.id and user_id = me;
  if existing.status = 'active' then return public.waldo_group_json(g); end if;
  if existing.status = 'blocked' then
    raise exception 'You can''t join this group' using errcode = '42501';
  end if;

  select i.id into invite_id from public.group_invites i
   where i.group_id = g.id and i.accepted_at is null
     and (i.token = p_invite or lower(i.email) = me_email)
   order by (i.token = p_invite) desc nulls last, i.created_date
   limit 1;
  let_in := g.join_policy = 'open' or p_invite = g.invite_code or invite_id is not null;

  -- Already waiting: keep their place in the queue (and don't email the
  -- admins again), only take the new note and map setting.
  if existing.status = 'requested' and not let_in then
    update public.group_members
       set message = coalesce(nullif(trim(left(p_message, 500)), ''), message),
           share_location = coalesce(p_share_location, share_location)
     where id = existing.id;
    return public.waldo_group_json(g);
  end if;

  if not let_in and (
    select count(*) from public.group_members where user_id = me and status = 'requested'
       and created_date > now() - interval '1 day') >= 20 then
    raise exception 'You''ve asked to join a lot of groups today. Try again tomorrow.' using errcode = '54000';
  end if;

  insert into public.group_members (group_id, user_id, role, status, share_location, message, invited_by_id, joined_at)
  values (g.id, me, 'member', case when let_in then 'active' else 'requested' end,
          coalesce(p_share_location, false),
          case when let_in then null else nullif(trim(left(p_message, 500)), '') end,
          (select invited_by_id from public.group_invites where id = invite_id),
          case when let_in then now() end)
  on conflict (group_id, user_id) do update set
    status = excluded.status,
    share_location = excluded.share_location,
    message = coalesce(excluded.message, public.group_members.message),
    invited_by_id = coalesce(excluded.invited_by_id, public.group_members.invited_by_id),
    joined_at = excluded.joined_at,
    created_date = case when public.group_members.status = 'requested' and excluded.status = 'active'
                        then public.group_members.created_date else now() end;

  if let_in and invite_id is not null then
    update public.group_invites set accepted_at = now() where id = invite_id;
  end if;

  select * into g from public.groups where id = g.id;
  return public.waldo_group_json(g);
end $$;

-- Leaves a group, or withdraws a request. The last admin has to make someone
-- else an admin first (or delete the group); if nobody else is left, leaving
-- deletes the group.
create or replace function public.waldo_group_leave(p_group_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  me text := public.waldo_uid();
  mine public.group_members;
begin
  select * into mine from public.group_members where group_id = p_group_id and user_id = me;
  if mine.id is null or mine.status = 'blocked' then return; end if;
  if mine.role = 'admin' and mine.status = 'active' and not exists (
    select 1 from public.group_members where group_id = p_group_id and role = 'admin' and status = 'active' and user_id <> me
  ) then
    if exists (select 1 from public.group_members where group_id = p_group_id and status = 'active' and user_id <> me) then
      raise exception 'You''re the only admin. Make someone else an admin before you leave, or delete the group.' using errcode = '42501';
    end if;
    delete from public.groups where id = p_group_id;
    return;
  end if;
  delete from public.group_members where id = mine.id;
end $$;

-- Your own settings in a group (for now, whether members see you on the map).
create or replace function public.waldo_group_set_my_settings(p_group_id text, p_share_location boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  g public.groups;
begin
  update public.group_members set share_location = coalesce(p_share_location, false)
   where group_id = p_group_id and user_id = public.waldo_uid() and status in ('active', 'requested');
  select * into g from public.groups where id = p_group_id;
  return public.waldo_group_json(g);
end $$;

-- Admin actions on a member: approve, decline, remove, block, unblock,
-- make_admin, make_member.
create or replace function public.waldo_group_manage_member(p_group_id text, p_user_id text, p_action text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  me text := public.waldo_uid();
  target public.group_members;
begin
  if not public.waldo_group_is_admin(p_group_id) then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  select * into target from public.group_members where group_id = p_group_id and user_id = p_user_id;
  if target.id is null then raise exception 'They aren''t in this group' using errcode = 'P0002'; end if;
  if p_user_id = me and p_action <> 'make_admin' then
    raise exception 'Use Leave group to change your own membership' using errcode = '22023';
  end if;

  case p_action
    when 'approve' then
      if target.status <> 'requested' then return; end if;
      update public.group_members set status = 'active', joined_at = now() where id = target.id;
    when 'decline' then
      if target.status <> 'requested' then return; end if;
      delete from public.group_members where id = target.id;
    when 'remove' then
      delete from public.group_members where id = target.id;
    when 'block' then
      update public.group_members set status = 'blocked', role = 'member', share_location = false where id = target.id;
    when 'unblock' then
      if target.status = 'blocked' then delete from public.group_members where id = target.id; end if;
    when 'make_admin' then
      if target.status <> 'active' then raise exception 'Only members can be admins' using errcode = '22023'; end if;
      update public.group_members set role = 'admin' where id = target.id;
    when 'make_member' then
      update public.group_members set role = 'member' where id = target.id;
    else
      raise exception 'Unknown action %', p_action using errcode = '22023';
  end case;
end $$;

-- Takes a post off a group. The poster or the group's admins can.
create or replace function public.waldo_group_remove_post(p_group_id text, p_post_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not (public.waldo_group_is_admin(p_group_id)
          or exists (select 1 from public.posts where id = p_post_id and created_by_id = public.waldo_uid())) then
    raise exception 'Only the person who posted it or an admin can remove it' using errcode = '42501';
  end if;
  delete from public.post_groups where group_id = p_group_id and post_id = p_post_id;
end $$;

-- Called when someone deletes their account: they leave every group. Groups
-- they were the only admin of get a new admin (whoever joined first), or are
-- deleted if nobody else is in them.
create or replace function public.waldo_groups_forget_user(p_user_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  gid text;
begin
  for gid in
    select m.group_id from public.group_members m
     where m.user_id = p_user_id and m.role = 'admin' and m.status = 'active'
       and not exists (select 1 from public.group_members o where o.group_id = m.group_id
                        and o.role = 'admin' and o.status = 'active' and o.user_id <> p_user_id)
  loop
    update public.group_members set role = 'admin'
     where id = (select id from public.group_members where group_id = gid and status = 'active' and user_id <> p_user_id
                  order by joined_at nulls last, created_date limit 1);
    if not found then delete from public.groups where id = gid; end if;
  end loop;
  delete from public.group_members where user_id = p_user_id;
end $$;

-- ---------------------------------------------------------------------------
-- Map: fellow group members who share their location with the group
-- ---------------------------------------------------------------------------

-- One row per person who is in at least one active group with you and has
-- turned on share_location in a group you share. Their place is a current
-- trip that's public (not private, not connections-only, not waiting for
-- review) else their home city. City level only. `groups` lists the shared
-- groups they show in.
create or replace function public.waldo_group_locations() returns table (
  user_id text,
  name text,
  avatar text,
  city text,
  state text,
  country text,
  lat double precision,
  lng double precision,
  is_home boolean,
  groups jsonb
)
language sql stable security definer set search_path = public as $$
  with me as (select public.waldo_uid() as id),
  shared as (
    select them.user_id, g.id as group_id, g.slug, g.name, g.icon
      from public.group_members mine
      join public.group_members them on them.group_id = mine.group_id
      join public.groups g on g.id = mine.group_id
     where mine.user_id = (select id from me) and mine.status = 'active'
       and them.status = 'active' and them.share_location and them.user_id <> mine.user_id
  ),
  people as (
    select s.user_id,
           jsonb_agg(jsonb_build_object('id', s.group_id, 'slug', s.slug, 'name', s.name, 'icon', s.icon) order by s.name) as groups
      from shared s group by s.user_id
  ),
  trips as (
    select distinct on (e.created_by_id) e.created_by_id, e.city, e.state, e.country,
           (e.coordinates->>'lat')::double precision as lat, (e.coordinates->>'lng')::double precision as lng
      from public.location_events e
     where e.created_by_id in (select user_id from people)
       and e.visibility = 'public' and not e.needs_review
       and e.start_date <= current_date and e.end_date >= current_date
       and e.coordinates ? 'lat' and e.coordinates ? 'lng'
     order by e.created_by_id, e.start_date desc
  )
  select u.id, public.waldo_display_name(u), u.avatar,
         coalesce(t.city, u.home_city), case when t.created_by_id is not null then t.state else u.home_state end,
         coalesce(t.country, u.home_country),
         coalesce(t.lat, u.home_lat), coalesce(t.lng, u.home_lng),
         t.created_by_id is null,
         p.groups
    from people p
    join public.users u on u.id = p.user_id and not u.deleted
    left join trips t on t.created_by_id = p.user_id
   where coalesce(t.lat, u.home_lat) is not null and coalesce(t.lng, u.home_lng) is not null
$$;

-- ---------------------------------------------------------------------------
-- Feed: posts shared to your groups join your Updates
-- ---------------------------------------------------------------------------

drop function if exists public.waldo_feed(timestamptz, integer);

-- As in 20261207000001_feed.sql, plus:
--   * posts shared to a group you're an active member of;
--   * `groups`: the groups a post was shared to that you can see (all of
--     them for your own posts), as [{id, slug, name, icon}];
--   * p_group_id: only posts shared to that group (members only; trips are
--     left out).
create function public.waldo_feed(p_before timestamptz default null, p_limit integer default 30, p_group_id text default null)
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

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke all on function
  public.waldo_group_count_members(),
  public.waldo_group_membership(text),
  public.waldo_group_is_admin(text),
  public.waldo_group_is_member(text),
  public.waldo_user_group_ids(text),
  public.waldo_group_slug(text, text),
  public.waldo_display_name(public.users),
  public.waldo_group_json(public.groups),
  public.waldo_group_get(text, text),
  public.waldo_my_groups(),
  public.waldo_group_search(text, integer),
  public.waldo_group_members(text),
  public.waldo_group_create(text, text, text, text, text, text),
  public.waldo_group_update(text, jsonb),
  public.waldo_group_reset_invite(text),
  public.waldo_group_delete(text),
  public.waldo_group_join(text, text, text, boolean),
  public.waldo_group_leave(text),
  public.waldo_group_set_my_settings(text, boolean),
  public.waldo_group_manage_member(text, text, text),
  public.waldo_group_remove_post(text, text),
  public.waldo_groups_forget_user(text),
  public.waldo_group_locations(),
  public.waldo_feed(timestamptz, integer, text)
from public, anon, authenticated;

-- The group page works signed out.
grant execute on function public.waldo_group_get(text, text), public.waldo_group_search(text, integer) to anon, authenticated;
grant execute on function
  public.waldo_my_groups(),
  public.waldo_group_members(text),
  public.waldo_group_create(text, text, text, text, text, text),
  public.waldo_group_update(text, jsonb),
  public.waldo_group_reset_invite(text),
  public.waldo_group_delete(text),
  public.waldo_group_join(text, text, text, boolean),
  public.waldo_group_leave(text),
  public.waldo_group_set_my_settings(text, boolean),
  public.waldo_group_manage_member(text, text, text),
  public.waldo_group_remove_post(text, text),
  public.waldo_group_locations(),
  public.waldo_feed(timestamptz, integer, text)
to authenticated;
grant execute on function public.waldo_groups_forget_user(text), public.waldo_user_group_ids(text) to service_role;
