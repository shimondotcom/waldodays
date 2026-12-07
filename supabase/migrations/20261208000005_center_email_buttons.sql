-- Email buttons are centred now (button() in
-- supabase/functions/_shared/emailLayout.js defaults to align: 'center').
-- The admin-editable templates keep their own copy of the HTML, so switch
-- their buttons too. Only the built-in button markup is replaced, so other
-- edits made in Admin are kept.
update public.email_templates
set body = replace(body,
      'align="left" style="margin:8px 0 24px;"',
      'align="center" style="margin:8px auto 24px;"'),
    updated_date = now()
where position('align="left" style="margin:8px 0 24px;"' in body) > 0;
