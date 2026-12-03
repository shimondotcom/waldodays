-- Photo updates: "what happened this week", with photos, emailed to the
-- people you choose. They sit next to trips (location_events), which are
-- unchanged.
--
-- A post is created and sent in one step by functions/sendPhotoUpdate, which
-- runs as the service role. The browser can read and delete its own posts but
-- can't insert or edit them, so a sent post can't be flipped back and re-sent.
--
-- Every email is recorded in public.deliveries like a trip update, with
-- post_id set instead of location_event_id, so the delivery report, nudges
-- and the Resend webhook work the same way for both.

create table public.posts (
  id text primary key default public.waldo_new_id(),
  caption text check (char_length(caption) <= 2000),
  images jsonb not null default '[]'::jsonb,
  -- null: everyone in your connections; otherwise an array of connection ids.
  audience jsonb,
  status text not null default 'sending' check (status in ('sending', 'sent')),
  sent_at timestamptz,
  recipient_count integer not null default 0,
  created_by text,
  created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index posts_creator_idx on public.posts (created_by_id, created_date desc);

create trigger posts_touch before update on public.posts
  for each row execute function public.waldo_touch();

alter table public.posts enable row level security;

create policy posts_select on public.posts for select to authenticated
  using (created_by_id = public.waldo_uid() or public.waldo_is_admin());
create policy posts_delete on public.posts for delete to authenticated
  using (created_by_id = public.waldo_uid());

grant select, delete on public.posts to authenticated;
grant select, insert, update, delete on public.posts to service_role;

-- Deliveries can belong to a trip or to a post (exactly one).
alter table public.deliveries alter column location_event_id drop not null;
alter table public.deliveries add column post_id text;
alter table public.deliveries
  add constraint deliveries_one_subject check (num_nonnulls(location_event_id, post_id) = 1);
create index deliveries_post_idx on public.deliveries (post_id);
