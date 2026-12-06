-- Phone contacts now come from the iOS/Android app (src/lib/deviceContacts.js,
-- googleContacts action sync_phone) as source 'phone'. The iPhone Shortcut
-- (source 'iphone', functions/contactsShortcut and its tokens) is gone.
update public.saved_contacts set source = 'phone' where source = 'iphone';
alter table public.saved_contacts drop constraint saved_contacts_source_check;
alter table public.saved_contacts add constraint saved_contacts_source_check
  check (source in ('google', 'file', 'android', 'phone'));

drop table if exists public.contact_import_tokens;
