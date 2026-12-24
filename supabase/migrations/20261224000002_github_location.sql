-- GitHub profile location: kept set to the person's current city, the same way
-- as their Slack status. It uses the same table, trigger and hourly job
-- (20261220000002_work_chat_status.sql); only the provider is new.
-- See supabase/functions/_shared/workStatus.ts.
alter table public.status_connections drop constraint if exists status_connections_provider_check;
alter table public.status_connections add constraint status_connections_provider_check
  check (provider in ('slack', 'roam', 'teams', 'github'));
