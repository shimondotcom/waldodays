-- Waldo now leads with Google Calendar: it finds your trips and emails the
-- people you choose on the day you arrive. Updates the two editable templates
-- that describe Waldo, but only where they still hold the previous built-in
-- wording (20261203000002), so edits made in Admin are kept.
-- Same content as DEFAULT_TEMPLATES in supabase/functions/_shared/emailTemplates.js.

update public.email_templates set
  subject = $tpl${{user_name}} is now in {{city}} ✈️$tpl$,
  body = $tpl$<p style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E0243A;">Location update</p>
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:400;color:#1C1917;">{{user_name}} is in {{city}}</h1>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">Hi {{recipient_name}}, {{user_name}} just shared a new stop on Waldo.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 28px;border:1px solid #E7E5E4;border-radius:18px;border-collapse:separate;overflow:hidden;">
{{#image_url}}<tr><td style="padding:0;line-height:0;"><img src="{{image_url}}" alt="" width="512" style="display:block;width:100%;max-width:512px;height:auto;max-height:280px;object-fit:cover;border:0;border-radius:18px 18px 0 0;" /></td></tr>{{/image_url}}<tr><td style="padding:22px 24px;background:#F7F4EF;border-radius:18px;">
<p style="margin:0 0 6px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#78716C;">Now in</p>
<p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.15;color:#1C1917;">{{city}}</p>
<p style="margin:4px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;color:#44403C;">{{country}}</p>
<p style="margin:12px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;color:#78716C;">{{date_range}}{{#duration}} &nbsp;·&nbsp; {{duration}}{{/duration}}</p>
</td></tr></table>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">Nearby, or know someone who is? Reply to this email and it goes straight to {{user_name}}.</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="left" style="margin:8px 0 24px;"><tr>
<td style="border-radius:999px;background:#E0243A;">
<a href="{{url}}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">See {{user_name}}'s profile</a>
</td></tr></table><div style="clear:both;"></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:12px 0 28px;"><div style="height:1px;line-height:1px;font-size:1px;background:#E7E5E4;">&nbsp;</div></td></tr></table>
<h2 style="margin:28px 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.4;font-weight:700;color:#1C1917;">Let your people know where you are</h2>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#78716C;">Connect your Google Calendar and Waldo finds your trips. On the day you land, the people you choose get a short email from you, so friends who live there know you're in town. No posting, no feed. It's free, and they don't need an account.</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="left" style="margin:8px 0 24px;"><tr>
<td style="border-radius:999px;background:#1C1917;">
<a href="https://waldo.community/login?mode=signup" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">Try Waldo</a>
</td></tr></table><div style="clear:both;"></div>$tpl$,
  description = $tpl$Sent to connections when someone arrives in a new city.$tpl$,
  updated_date = now()
where name = $tpl$location_update_email$tpl$ and md5(body) = $tpl$3066c374cf3df7c38507297414912ca4$tpl$;

update public.email_templates set
  subject = $tpl${{inviter_name}} added you on Waldo$tpl$,
  body = $tpl$<p style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E0243A;">You've been added</p>
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:400;color:#1C1917;">{{inviter_name}} wants to keep you in the loop</h1>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">Hi {{recipient_name}}, <strong>{{inviter_name}}</strong> added you on Waldo, so you know where they are without having to ask.</p>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">When {{inviter_name}} travels, you'll get a short email on the day they arrive, with the city and the dates. Reply to write back. If they're ever coming to your city, you'll be the first to know.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;background:#F7F4EF;border-radius:16px;"><tr><td style="padding:20px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#44403C;"><table role="presentation" cellpadding="0" cellspacing="0" style="margin:0;"><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;">No app to download and no account needed</td></tr><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;">City-level only, never GPS tracking</td></tr><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;">Unsubscribe with one click, any time</td></tr></table></td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" align="left" style="margin:8px 0 24px;"><tr>
<td style="border-radius:999px;background:#1C1917;">
<a href="{{app_url}}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">What is Waldo?</a>
</td></tr></table><div style="clear:both;"></div>$tpl$,
  description = $tpl$Sent when someone adds a connection by email: explains Waldo and what they'll receive.$tpl$,
  updated_date = now()
where name = $tpl$invite_email$tpl$ and md5(body) = $tpl$9199714d3c7aaee1bf4286a751452aac$tpl$;
