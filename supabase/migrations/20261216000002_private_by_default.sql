-- Location privacy (2026-12-16).
-- 1. Trips are private unless the owner shares them. Private trips count your
--    days but never appear on the public profile, the email signature or the
--    embed, and never trigger arrival emails. Existing trips keep their setting.
alter table public.location_events alter column visibility set default 'private';

-- 2. Google Calendar trips are private too unless the person turns on
--    "Share trips automatically". Existing connections keep their choice.
alter table public.calendar_connections alter column auto_share set default false;

-- 3. Following a public profile needs the owner's approval. After the follower
--    confirms their email, the owner gets an Approve / Decline email; only an
--    approval adds the follower to People (and so to arrival emails).
alter table public.follow_requests
  add column approve_token text unique,
  add column approved_date timestamptz,
  add column declined_date timestamptz;
