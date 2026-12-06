-- Addresses Waldo can't email: Resend won't deliver to them after a hard
-- bounce or a spam report (its suppression list, shared by every email this
-- account sends). Kept in sync by resendWebhook (suppression.added /
-- suppression.removed) and filled once from Resend when this was added.
create table if not exists public.email_suppressions (
  email text primary key,              -- lower-case
  origin text not null default 'bounce' check (origin in ('bounce', 'complaint', 'manual')),
  created_at timestamptz not null default now()
);
alter table public.email_suppressions enable row level security;
grant select, insert, update, delete on public.email_suppressions to service_role;

create or replace function public.waldo_suppression_status(addr text) returns text
language sql stable security definer set search_path = public as $$
  select case origin when 'bounce' then 'bounced' else 'complained' end
    from public.email_suppressions where email = lower(trim(addr));
$$;
revoke all on function public.waldo_suppression_status(text) from public, anon, authenticated;

-- A connection's email_status follows the address: added or changed to an
-- address on the list, it's marked straight away (so no email is wasted on
-- it); changed to any other address, it's 'ok' again.
create or replace function public.waldo_reset_connection_email_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.connected_user_email is distinct from old.connected_user_email then
    new.email_status := coalesce(public.waldo_suppression_status(new.connected_user_email), 'ok');
  end if;
  return new;
end;
$$;
drop trigger if exists connections_reset_email_status on public.connections;
create trigger connections_reset_email_status before insert or update on public.connections
  for each row execute function public.waldo_reset_connection_email_status();

-- For the contact picker: which of these addresses Waldo can't email.
create or replace function public.waldo_unreachable_emails(emails text[]) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(s.email), '{}')
    from public.email_suppressions s
   where auth.uid() is not null
     and s.email = any (select lower(trim(e)) from unnest(emails[1:2000]) e);
$$;
revoke all on function public.waldo_unreachable_emails(text[]) from public, anon;
grant execute on function public.waldo_unreachable_emails(text[]) to authenticated;

-- Brings every connection's email_status in line with the list (used by
-- syncSuppressions). Returns how many connections changed.
create or replace function public.waldo_apply_email_suppressions() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; m integer;
begin
  update public.connections c
     set email_status = case s.origin when 'bounce' then 'bounced' else 'complained' end
    from public.email_suppressions s
   where s.email = lower(trim(c.connected_user_email)) and c.email_status = 'ok';
  get diagnostics n = row_count;
  -- Lifted from the list: only clear bounces, since a spam report recorded by
  -- the webhook for this sender should stay.
  update public.connections c
     set email_status = 'ok'
   where c.email_status = 'bounced'
     and c.connected_user_email is not null
     and not exists (select 1 from public.email_suppressions s where s.email = lower(trim(c.connected_user_email)));
  get diagnostics m = row_count;
  return n + m;
end $$;
revoke all on function public.waldo_apply_email_suppressions() from public, anon, authenticated;
grant execute on function public.waldo_apply_email_suppressions() to service_role;

-- No daily sync: the RESEND_API_KEY the functions use is send-only and can't
-- read /suppressions. resendWebhook keeps email_suppressions current via
-- suppression.added / suppression.removed. See syncSuppressions for a manual backfill.
