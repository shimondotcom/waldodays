-- Emails follow the new homepage: Waldo is a days tracker, not a social app.
--  - invite_email: rewritten as a short location-sharing invite (they added
--    you, you'll hear when they arrive somewhere, one line on Waldo). The
--    whole row is replaced.
--  - Other templates: only the built-in wording is replaced, so edits made in
--    Admin are kept. Same text as DEFAULT_TEMPLATES in
--    supabase/functions/_shared/emailTemplates.js.

update public.email_templates set
  subject = $tpl${{inviter_first_name}} is sharing their city with you$tpl$,
  body = $tpl$<p style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E0243A;">Location sharing</p>
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:400;color:#1C1917;">{{inviter_first_name}} is sharing their city with you</h1>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">Hi {{recipient_name}}, <strong>{{inviter_name}}</strong> added you on Waldo. Whenever they arrive in a new city, you&rsquo;ll get a short email saying which one. Just the city, never their exact location.</p>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#78716C;">Waldo is a days tracker: it logs the city and country you&rsquo;re in and counts your days in each, for taxes, visas, or letting friends and coworkers know where you are. It&rsquo;s free while in beta.</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:8px auto 24px;"><tr>
<td style="border-radius:999px;background:#1C1917;">
<a href="{{signup_url}}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">Try Waldo</a>
</td></tr></table><div style="clear:both;"></div>
<p style="margin:16px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#78716C;">Rather not get these? <a href="{{unsubscribe_url}}" style="color:inherit;">Opt out</a> and {{inviter_first_name}} won't be able to add you again.</p>$tpl$,
  description = $tpl$Sent when someone adds a person in People. Short, like a location-sharing invite, city-level only: they added you, you will hear when they arrive in a new city, and one line on what Waldo is.$tpl$,
  variables = $tpl$["inviter_name","inviter_first_name","recipient_name","email","app_url","signup_url","unsubscribe_url"]$tpl$::jsonb
where name = 'invite_email';

update public.email_templates
set body = replace(body,
  $tpl$Let your people know where you are$tpl$,
  $tpl$Know exactly where you spent every day$tpl$)
where name = 'location_update_email';
update public.email_templates
set body = replace(body,
  $tpl$Connect your Google Calendar and Waldo finds your trips. On the day you land, the people you choose get a short email from you, so friends who live there know you're in town. No posting, no algorithm, and your friends don't need an account.$tpl$,
  $tpl$Waldo counts your days in every country and US state, straight from your Google Calendar, and tells you where you stand on the 183-day rule and other tax and visa tests. When someone asks where you were in March 2023, you'll have the answer. Free while in beta.$tpl$)
where name = 'location_update_email';
update public.email_templates
set body = replace(body,
  $tpl$Add your next stop so the people following along know where to find you.$tpl$,
  $tpl$Add your next stop so your day count stays complete.$tpl$)
where name = 'location_expiry_reminder';
