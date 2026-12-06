-- Google contacts can come from several Google accounts (a work and a
-- personal one). `account` is the Google address an import came from, so
-- refreshing or removing one account leaves the others' contacts alone.
-- Null for rows from other sources, and for Google imports made before this
-- (the next Google import takes those over).
alter table public.saved_contacts add column account text;
create index saved_contacts_user_source_account_idx on public.saved_contacts (user_id, source, account);
