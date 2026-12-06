-- A calendar trip that carries on where one of your own trips ends, in the
-- same city, extends your trip instead of adding a second row. This remembers
-- what the calendar did, so it can be undone if the event goes away:
--   { "key": calendar trip key, "from": your end date, "to": the end it set }
-- Written by functions/_shared/googleCalendar.ts.
alter table public.location_events add column if not exists calendar_extension jsonb;
