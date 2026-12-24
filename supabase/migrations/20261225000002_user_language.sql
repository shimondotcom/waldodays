-- The language someone reads Waldo in (Dec 2026): 'en', 'de', 'es', 'pt', 'he',
-- 'ar' or 'zh', as picked in the 🌐 menu. The website saves it for the emails
-- Waldo sends them. Null until their next visit, which means English.
alter table public.users
  add column if not exists language text;

grant update (language) on public.users to authenticated;
