-- Waldo has a Feed now, so the emails stop promising "no feed" and keep "no
-- algorithm" (the Feed is in time order). Only replaces the built-in wording,
-- so edits made in Admin are kept. Same text as DEFAULT_TEMPLATES in
-- supabase/functions/_shared/emailTemplates.js.
update public.email_templates
set body = replace(body,
  'No posting, no feed, and your friends don''t need an account.',
  'No posting, no algorithm, and your friends don''t need an account.')
where name = 'location_update_email';

update public.email_templates
set body = replace(body,
  'Straight to your inbox, with no feed or algorithm',
  'Straight to your inbox, with no algorithm in between')
where name = 'invite_email';
