-- Waldo has no free plan: drop "It's free" from the pitch in the arrival email.
update public.email_templates
set body = replace(body,
  'No posting, no feed. It''s free, and they don''t need an account.',
  'No posting, no feed, and your friends don''t need an account.')
where name = 'location_update_email';
