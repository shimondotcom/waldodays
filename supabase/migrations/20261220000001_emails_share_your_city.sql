-- Emails follow the new homepage (Dec 20 2026): Waldo shares the city you're in,
-- never your exact location; counting days is a bonus.
--  - invite_email: the whole row is replaced.
--  - Other templates: only the built-in wording is replaced, so edits made in
--    Admin are kept. Same text as DEFAULT_TEMPLATES in
--    supabase/functions/_shared/emailTemplates.js.


update public.email_templates set
  subject = $tpl${{inviter_first_name}} is sharing their city with you$tpl$,
  body = $tpl$<p style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E0243A;">Location sharing</p>
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:400;color:#1C1917;">{{inviter_first_name}} is sharing their city with you</h1>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">Hi {{recipient_name}}, <strong>{{inviter_name}}</strong> added you on Waldo, so you&rsquo;ll always know which city they&rsquo;re in. When they land somewhere new, you&rsquo;ll get a short email saying where. Just the city, never their exact location.</p>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#78716C;">Waldo lets you share the city you&rsquo;re in with friends, family and coworkers, in your email signature, on a profile link and in emails like this one. It counts your days in each country too. It&rsquo;s free while in beta.</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:8px auto 24px;"><tr>
<td style="border-radius:999px;background:#1C1917;">
<a href="{{signup_url}}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">Share my city too</a>
</td></tr></table><div style="clear:both;"></div>
<p style="margin:16px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#78716C;">Rather not get these? <a href="{{unsubscribe_url}}" style="color:inherit;">Opt out</a> and {{inviter_first_name}} won't be able to add you again.</p>$tpl$,
  description = $tpl$Sent when someone adds a person in People. Short, like a location-sharing invite, city-level only: they added you, you will hear when they arrive in a new city, and one line on what Waldo is (sharing your city; day counting as a bonus).$tpl$,
  variables = $tpl$["inviter_name","inviter_first_name","recipient_name","email","app_url","signup_url","unsubscribe_url"]$tpl$::jsonb
where name = 'invite_email';

update public.email_templates
set body = replace(body,
  $tpl$Know exactly where you spent every day$tpl$,
  $tpl$Let people know where you are$tpl$)
where name = 'location_update_email';

update public.email_templates
set body = replace(body,
  $tpl$Waldo counts your days in every country and US state, straight from your Google Calendar, and tells you where you stand on the 183-day rule and other tax and visa tests. When someone asks where you were in March 2023, you'll have the answer. Free while in beta.$tpl$,
  $tpl$Waldo shares the city you're in, never your exact location: in your email signature, on a profile link, and in a short email like this one when you land somewhere new. It updates itself from your Google Calendar, and counts your days in each country too. Free while in beta.$tpl$)
where name = 'location_update_email';

update public.email_templates
set body = replace(body,
  $tpl$Add your next stop so your day count stays complete.$tpl$,
  $tpl$Add your next stop so your signature, your profile and your people show the right city.$tpl$)
where name = 'location_expiry_reminder';

update public.email_templates
set body = replace(body,
  $tpl$Add where you are so your day count stays complete.$tpl$,
  $tpl$Add where you are so your signature, your profile and your people show the right city.$tpl$)
where name = 'location_followup_reminder';

update public.email_templates
set body = replace(body,
  $tpl$Connect Google Calendar and Waldo picks up your trips by itself, so no day goes uncounted.$tpl$,
  $tpl$Connect Google Calendar and Waldo picks up your trips by itself, so your city stays current.$tpl$)
where name = 'location_followup_reminder';
