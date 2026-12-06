-- What the last calendar sync did with each trip it found (event names, place,
-- dates, and whether it was added or why not). Written by
-- functions/_shared/googleCalendar.ts; shown to the owner on the Journal page.
alter table public.calendar_connections add column if not exists last_summary jsonb;
