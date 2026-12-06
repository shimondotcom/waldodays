-- Spam safeguard: when too many of someone's updates bounce or get marked as
-- spam, their sending pauses (set by resendWebhook through
-- _shared/sendingHealth.ts) until an admin resumes it. Users can't change
-- these columns themselves (no column grant).
alter table public.users
  add column if not exists sending_paused_at timestamptz,
  add column if not exists sending_paused_reason text,
  add column if not exists sending_resumed_at timestamptz;

-- Admins resume a paused sender from the admin dashboard. Only bounces and
-- complaints after this point count towards a new pause.
create or replace function public.waldo_resume_sending(target text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.waldo_is_admin() then
    raise exception 'Not allowed';
  end if;
  update public.users
     set sending_paused_at = null, sending_paused_reason = null, sending_resumed_at = now()
   where id = target;
end $$;

revoke all on function public.waldo_resume_sending(text) from public, anon;
grant execute on function public.waldo_resume_sending(text) to authenticated;
