-- Contacts brought in from Google Contacts are kept, so you can come back to
-- Connections -> Import and add more people without going through Google
-- again. "Refresh from Google" replaces the list; "Remove saved contacts"
-- deletes it. Only the service role reads this table: the browser goes
-- through functions/googleContacts (actions list / finish / clear).

create table public.saved_contacts (
  user_id text not null,
  email_key text not null,          -- lower-cased email, for de-duplication
  email text not null,
  name text not null default '',
  source text not null default 'google' check (source in ('google')),
  created_date timestamptz not null default now(),
  primary key (user_id, email_key)
);

alter table public.saved_contacts enable row level security;
-- No policies: service role only.
revoke all on public.saved_contacts from anon, authenticated;
grant select, insert, update, delete on public.saved_contacts to service_role;
