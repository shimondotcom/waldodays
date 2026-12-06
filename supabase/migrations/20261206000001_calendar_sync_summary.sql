-- What the last calendar sync saw, as counts only (events read, trips found,
-- skipped as already in your journal, at home, ...). Never event titles.
alter table public.calendar_connections add column last_summary jsonb;
