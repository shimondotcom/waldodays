-- Contacts from an uploaded file are kept too (Import is now its own step:
-- importing saves contacts; Add from contacts is where you pick who to add).
alter table public.saved_contacts drop constraint saved_contacts_source_check;
alter table public.saved_contacts add constraint saved_contacts_source_check check (source in ('google', 'file'));
