-- Contacts from a phone: 'iphone' (the Waldo Contacts Shortcut, through
-- functions/contactsShortcut) and 'android' (the browser's contact picker).
alter table public.saved_contacts drop constraint saved_contacts_source_check;
alter table public.saved_contacts add constraint saved_contacts_source_check
  check (source in ('google', 'file', 'iphone', 'android'));

-- Single-use tokens that let the iPhone Shortcut (which has no Waldo session)
-- send contacts for the person who tapped "Sync iPhone contacts". Only the
-- SHA-256 of the token is kept; it expires after 30 minutes.
create table public.contact_import_tokens (
  token_hash text primary key,
  user_id text not null,
  created_date timestamptz not null default now()
);

alter table public.contact_import_tokens enable row level security;
-- No policies: service role only.
revoke all on public.contact_import_tokens from anon, authenticated;
grant select, insert, delete on public.contact_import_tokens to service_role;
