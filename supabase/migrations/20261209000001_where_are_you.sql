-- "Where are you?" replaces "Request Home Base". Instead of asking where
-- someone lives, you ask where they are, once. They answer with a city and how
-- long they're there (a day, a few days, a week, a month, or "I live here").
--
-- A stay is kept in here_* with an end time (here_until); once it passes, the
-- app shows where they live (home_*) if known, or nothing. "I live here" is
-- saved to home_* as before. Nothing is tracked or refreshed: each answer is
-- one reply to one request.
--
-- The request itself still uses home_base_status ('pending' while it waits,
-- 'provided' once answered) and home_base_request_token (the one-time link).

alter table public.connections
  add column if not exists here_city text,
  add column if not exists here_state text,
  add column if not exists here_country text,
  add column if not exists here_country_code text,
  add column if not exists here_lat double precision,
  add column if not exists here_lng double precision,
  add column if not exists here_until timestamptz,
  add column if not exists here_shared_at timestamptz,
  add column if not exists where_requested_at timestamptz;

-- The email (editable in Admin → Email templates). Generated from
-- supabase/functions/_shared/emailTemplates.js; an existing row is kept.
insert into public.email_templates (name, subject, body, description, variables)
values (
  $tpl$where_are_you_request$tpl$,
  $tpl$Where are you? {{requester_name}} is asking$tpl$,
  $tpl$<p style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E0243A;">A question from {{requester_name}}</p>
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:400;color:#1C1917;">Hi {{friend_first_name}}, where are you?</h1>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;"><strong>{{requester_name}}</strong> would love to know where in the world you are right now, so they know who's nearby and who to look up next time they're in town.</p>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#44403C;">Pick your city, say how long you're there (a day, a week, or you live there) and you're done. It takes about ten seconds.</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:8px auto 24px;"><tr>
<td style="border-radius:999px;background:#E0243A;">
<a href="{{submit_url}}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">Tell them where I am</a>
</td></tr></table><div style="clear:both;"></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;background:#F7F4EF;border-radius:16px;"><tr><td style="padding:20px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#44403C;"><table role="presentation" cellpadding="0" cellspacing="0" style="margin:0;"><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;"><strong>One answer, one time.</strong> This isn't tracking, and nothing updates on its own</td></tr><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;"><strong>Your city only</strong>, nothing more precise</td></tr><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;"><strong>It ends when you say</strong>: a short stay drops off their map automatically</td></tr><tr><td valign="top" style="padding:3px 10px 3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#E0243A;">&#10003;</td><td style="padding:3px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#44403C;"><strong>No account</strong> and nothing to install</td></tr></table></td></tr></table>
<p style="margin:16px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#78716C;">Rather not say? Just ignore this email and nothing happens.</p>$tpl$,
  $tpl$Sent when someone asks a friend "Where are you?": a one-time answer, not tracking.$tpl$,
  $tpl$["requester_name","friend_first_name","submit_url"]$tpl$::jsonb
)
on conflict (name) do nothing;
