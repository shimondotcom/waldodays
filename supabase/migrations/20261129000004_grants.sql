-- Explicit table privileges. Newer Supabase projects don't grant the API roles
-- access to new tables automatically; row level security policies (schema
-- migration) still decide which rows each signed-in user can see or change.
-- "anon" (signed-out visitors) gets no direct table access: public pages go
-- through edge functions.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to service_role;

grant select, insert, update, delete on
  public.connections, public.location_events, public.comments, public.email_templates,
  public.twitter_connections
to authenticated;
grant select on public.friend_locations, public.activities, public.waitlist to authenticated;

-- users: read (own row, or all for admins, per policy); update only these columns.
grant select on public.users to authenticated;
revoke insert, update, delete on public.users from authenticated;
grant update (profile_id, has_seen_tutorial, timezone, notification_frequency) on public.users to authenticated;
