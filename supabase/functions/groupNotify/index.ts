// Emails about groups. Joining, approving and the rest happen in the database
// (waldo_group_* functions in supabase/migrations/20261208000001_groups.sql);
// the browser calls this afterwards for the emails that go with them.
//
// Body: { action, groupId, ... }
//   invite   { emails: string[], note?: string }  admins: emails an invite
//            link that lets each person in without approval. Skips people
//            already in the group, addresses invited in the last 7 days and
//            addresses that bounced or reported spam.
//   request  {}                 after asking to join: emails the admins, once
//            per request.
//   approved { userId }         admins, after approving: emails that member,
//            once.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { escapeHtml, sendEmail, SITE_URL } from '../_shared/email.js';
import { CONTACT_EMAILS_ENABLED } from '../_shared/plans.js';
import { groupApprovedEmail, groupInviteEmail, groupRequestEmail } from '../_shared/emailTemplates.js';
import { PAUSED_MESSAGE } from '../_shared/sendingHealth.ts';

const MAX_PER_CALL = 25;
const MAX_PER_GROUP_PER_DAY = 200;
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;

// deno-lint-ignore no-explicit-any
const displayName = (u: any) => (u?.display_name || u?.full_name || String(u?.email || '').split('@')[0] || 'Someone').trim();
const groupUrl = (slug: string) => `${SITE_URL}/g/${encodeURIComponent(slug)}`;

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { action, groupId } = body as { action?: string; groupId?: string };
    if (typeof groupId !== 'string' || !groupId) return Response.json({ error: 'Missing groupId' }, { status: 400 });

    const db = getServiceClient();
    const { data: group, error: groupError } = await db.from('groups').select('*').eq('id', groupId).maybeSingle();
    if (groupError) throw groupError;
    if (!group) return Response.json({ error: 'Group not found' }, { status: 404 });

    const { data: mine } = await db.from('group_members').select('*')
      .eq('group_id', groupId).eq('user_id', user.id).maybeSingle();
    const isAdmin = mine?.status === 'active' && mine?.role === 'admin';

    if (action === 'invite') {
      // Emails to people who haven't joined Waldo are switched off (plans.js). Share the group link instead.
      if (!CONTACT_EMAILS_ENABLED) {
        return Response.json({ error: 'Email invites are off. Share the group link instead.' }, { status: 403 });
      }
      if (!isAdmin) return Response.json({ error: 'Only admins can invite people' }, { status: 403 });
      if (user.sending_paused_at) return Response.json({ error: PAUSED_MESSAGE }, { status: 403 });

      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
      const raw: string[] = Array.isArray(body.emails) ? body.emails.filter((e: unknown) => typeof e === 'string') : [];
      const emails = [...new Set(raw.map((e) => e.trim().toLowerCase()).filter((e) => EMAIL_RE.test(e)))];
      if (!emails.length) return Response.json({ error: 'Add at least one email address.' }, { status: 400 });
      if (emails.length > MAX_PER_CALL) {
        return Response.json({ error: `Invite up to ${MAX_PER_CALL} people at a time.` }, { status: 400 });
      }

      const since = new Date(Date.now() - 24 * 3600e3).toISOString();
      const { count: today } = await db.from('group_invites').select('id', { count: 'exact', head: true })
        .eq('group_id', groupId).gte('created_date', since);
      if ((today ?? 0) + emails.length > MAX_PER_GROUP_PER_DAY) {
        return Response.json({ error: `A group can send up to ${MAX_PER_GROUP_PER_DAY} invites a day. Share the invite link instead.` }, { status: 429 });
      }

      const weekAgo = new Date(Date.now() - 7 * 24 * 3600e3).toISOString();
      const [{ data: members }, { data: recent }, { data: suppressed }] = await Promise.all([
        db.from('group_members').select('user_id, status, users!inner(email)').eq('group_id', groupId).in('status', ['active', 'blocked']),
        db.from('group_invites').select('email').eq('group_id', groupId).gte('created_date', weekAgo),
        db.from('email_suppressions').select('email').in('email', emails),
      ]);
      // deno-lint-ignore no-explicit-any
      const inGroup = new Set((members || []).map((m: any) => String(m.users?.email || '').toLowerCase()));
      const recentlyInvited = new Set((recent || []).map((r) => String(r.email).toLowerCase()));
      const unreachable = new Set((suppressed || []).map((r) => String(r.email).toLowerCase()));

      const skipped: { email: string; reason: string }[] = [];
      const toSend = emails.filter((email) => {
        if (inGroup.has(email)) skipped.push({ email, reason: 'already in the group' });
        else if (recentlyInvited.has(email)) skipped.push({ email, reason: 'invited in the last week' });
        else if (unreachable.has(email)) skipped.push({ email, reason: 'earlier emails bounced or were reported as spam' });
        else return true;
        return false;
      });

      const inviterName = displayName(user);
      let sent = 0;
      for (const email of toSend) {
        const { data: invite, error: inviteError } = await db.from('group_invites')
          .insert({ group_id: groupId, email, note: note || null, invited_by_id: user.id })
          .select('token').single();
        if (inviteError) throw inviteError;
        const { subject, html, preheader } = groupInviteEmail({
          inviterName,
          groupName: group.name,
          groupIcon: group.icon,
          description: group.description,
          memberCount: group.member_count,
          note,
          joinUrl: `${groupUrl(group.slug)}?invite=${invite.token}`,
        });
        try {
          await sendEmail(email, subject, html, `${inviterName} via Waldo`, {
            campaign: 'group_invite',
            replyTo: user.email,
            preheader,
            reason: `You're getting this because ${escapeHtml(inviterName)} invited you to a group on Waldo.`,
          });
          sent++;
        } catch (e) {
          console.error(`[groupNotify] invite to ${email} failed:`, (e as Error).message);
          skipped.push({ email, reason: "couldn't send" });
        }
      }
      return Response.json({ success: true, sent, skipped });
    }

    if (action === 'request') {
      if (mine?.status !== 'requested' || mine.request_notified_at) return Response.json({ success: true, sent: 0 });
      await db.from('group_members').update({ request_notified_at: new Date().toISOString() }).eq('id', mine.id);

      const [{ data: admins }, { count: pending }] = await Promise.all([
        db.from('group_members').select('users!inner(email, deleted)')
          .eq('group_id', groupId).eq('role', 'admin').eq('status', 'active').limit(5),
        db.from('group_members').select('id', { count: 'exact', head: true }).eq('group_id', groupId).eq('status', 'requested'),
      ]);
      const { subject, html, preheader } = groupRequestEmail({
        requesterName: displayName(user),
        groupName: group.name,
        message: mine.message,
        reviewUrl: `${groupUrl(group.slug)}?tab=members`,
        pendingCount: pending ?? 1,
      });
      let sent = 0;
      // deno-lint-ignore no-explicit-any
      for (const admin of (admins || []) as any[]) {
        if (!admin.users?.email || admin.users.deleted) continue;
        try {
          await sendEmail(admin.users.email, subject, html, 'Waldo', { campaign: 'group_request', preheader });
          sent++;
        } catch (e) {
          console.error('[groupNotify] request email failed:', (e as Error).message);
        }
      }
      return Response.json({ success: true, sent });
    }

    if (action === 'approved') {
      if (!isAdmin) return Response.json({ error: 'Only admins can do that' }, { status: 403 });
      const userId = typeof body.userId === 'string' ? body.userId : '';
      const { data: member } = await db.from('group_members').select('id, status, approval_notified_at, users!inner(email, deleted)')
        .eq('group_id', groupId).eq('user_id', userId).maybeSingle();
      // deno-lint-ignore no-explicit-any
      const m = member as any;
      if (!m || m.status !== 'active' || m.approval_notified_at || !m.users?.email || m.users.deleted) {
        return Response.json({ success: true, sent: 0 });
      }
      await db.from('group_members').update({ approval_notified_at: new Date().toISOString() }).eq('id', m.id);
      const { subject, html, preheader } = groupApprovedEmail({
        groupName: group.name,
        groupIcon: group.icon,
        groupUrl: groupUrl(group.slug),
      });
      await sendEmail(m.users.email, subject, html, 'Waldo', { campaign: 'group_approved', preheader });
      return Response.json({ success: true, sent: 1 });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[groupNotify]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
