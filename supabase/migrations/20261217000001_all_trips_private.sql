-- All trips are private (2026-12-17). There is no "public" trip any more: no
-- page lists anyone's trips. The profile page, email signature and embed show
-- only the city someone is in now (see functions/_shared/currentPlace.ts).
--
-- What's left of visibility is whether your People (connections you added or
-- follow requests you approved) get an arrival email:
--   'connections' - yes (every trip you log; calendar trips once you tap
--                   "Tell People", or straight away with auto-tell on)
--   'private'     - no (calendar trips still waiting for you)
-- Former 'public' trips become 'connections', which is who they reached anyway.
update public.location_events set visibility = 'connections' where visibility = 'public';
alter table public.location_events alter column visibility set default 'connections';
