-- People who got an invite ("X added you on Waldo") can opt out of that
-- person's updates with a button in the email (Unsubscribe page →
-- functions/unsubscribeConnection). The connection is deleted and the address
-- is remembered here, so the same person can't add them again (inviteUser
-- refuses). Only the service role reads or writes it.
create table if not exists public.connection_opt_outs (
  user_id text not null,                -- the Waldo user they opted out of
  email text not null,                  -- lower-case
  created_at timestamptz not null default now(),
  primary key (user_id, email)
);
alter table public.connection_opt_outs enable row level security;
grant select, insert, update, delete on public.connection_opt_outs to service_role;

-- Add the opt-out block to the end of the stored invite email. Appended rather
-- than regenerated, so edits made in Admin are kept. Same HTML as
-- INVITE_OPT_OUT in supabase/functions/_shared/emailTemplates.js.
update public.email_templates
set body = body || E'\n' || $optout$<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:12px 0 28px;"><div style="height:1px;line-height:1px;font-size:1px;background:#E7E5E4;">&nbsp;</div></td></tr></table>
<h2 style="margin:28px 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.4;font-weight:700;color:#1C1917;">Not for you?</h2>
<p style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#78716C;">That's completely fine. If you'd rather not get updates from {{inviter_name}}, click below and you're off their list. They won't be able to add you again.</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="left" style="margin:8px 0 24px;"><tr>
<td style="border-radius:999px;background:#FFFFFF;border:1.5px solid #1C1917;">
<a href="{{unsubscribe_url}}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1;color:#1C1917;text-decoration:none;border-radius:999px;">No thanks, opt me out</a>
</td></tr></table><div style="clear:both;"></div>$optout$,
    variables = case when variables ? 'unsubscribe_url' then variables
                     else coalesce(variables, '[]'::jsonb) || '["unsubscribe_url"]'::jsonb end,
    updated_date = now()
where name = 'invite_email'
  and position('{{unsubscribe_url}}' in body) = 0;
