-- Waldo Pro: the look of emails sent from a member's own domain
-- (supabase/functions/_shared/brandStyle.js). Empty means Waldo's look.
alter table public.custom_domains
  add column if not exists brand_style jsonb not null default '{}'::jsonb;
