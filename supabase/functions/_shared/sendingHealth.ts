// Spam safeguard. Waldo sends everyone's updates from one domain, so one
// person mailing a bought or scraped list, or people who don't want their
// mail, would hurt delivery for everybody. After each bounce or spam report
// (resendWebhook) the sender's recent record is checked, and past these
// limits their sending pauses until an admin resumes it (admin dashboard).
//
// One friend marking an update as spam, or an old address bouncing, is normal
// and doesn't pause anyone.
import { getServiceClient } from './compat.ts';
import { escapeHtml, sendEmail, SITE_URL } from './email.js';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export const PAUSE_RULES = {
  windowDays: 30,
  // 3 spam reports, or 2 when they're at least 5% of what was sent.
  complaints: 3,
  complaintsAtRate: 2,
  complaintRate: 0.05,
  // 8 hard bounces that are at least 10% of what was sent.
  bounces: 8,
  bounceRate: 0.1,
};

export type SenderStats = { sent: number; bounced: number; complained: number };

/** Why this record should pause sending, or null if it's fine. */
export function pauseReason({ sent, bounced, complained }: SenderStats, rules = PAUSE_RULES): string | null {
  const n = Math.max(sent, 1);
  if (complained >= rules.complaints || (complained >= rules.complaintsAtRate && complained / n >= rules.complaintRate)) {
    return `${complained} people marked your updates as spam in the last ${rules.windowDays} days.`;
  }
  if (bounced >= rules.bounces && bounced / n >= rules.bounceRate) {
    return `${bounced} of the last ${sent} emails bounced (the addresses don't exist or don't accept mail).`;
  }
  return null;
}

const REACHED = ['sent', 'delivered', 'delayed', 'bounced', 'complained'];

async function senderStats(userId: string, since: string): Promise<SenderStats> {
  const db = getServiceClient();
  const count = async (statuses: string[]) => {
    const { count, error } = await db.from('deliveries').select('id', { count: 'exact', head: true })
      .eq('sender_user_id', userId).in('status', statuses).gte('created_date', since);
    if (error) throw error;
    return count ?? 0;
  };
  const [sent, bounced, complained] = await Promise.all([count(REACHED), count(['bounced']), count(['complained'])]);
  return { sent, bounced, complained };
}

/** Whether this user's sending is paused right now (re-read from the database). */
export async function isSendingPaused(userId: string): Promise<boolean> {
  const { data } = await getServiceClient().from('users').select('sending_paused_at').eq('id', userId).maybeSingle();
  return !!data?.sending_paused_at;
}

export const PAUSED_MESSAGE =
  "Sending is paused on your account because too many recent emails bounced or were marked as spam. Reply to the email we sent you and we'll sort it out.";

/**
 * Checks the sender's recent record and pauses them if it's past the limits.
 * Emails the sender and the admins the first time. Returns the reason if a
 * pause was set now.
 */
export async function checkSender(userId: string): Promise<string | null> {
  const db = getServiceClient();
  const { data: user } = await db.from('users')
    .select('id, email, full_name, display_name, sending_paused_at, sending_resumed_at')
    .eq('id', userId).maybeSingle();
  if (!user || user.sending_paused_at) return null;

  const windowStart = Date.now() - PAUSE_RULES.windowDays * 86400e3;
  const resumed = user.sending_resumed_at ? Date.parse(user.sending_resumed_at) : 0;
  const since = new Date(Math.max(windowStart, resumed)).toISOString();
  const reason = pauseReason(await senderStats(userId, since));
  if (!reason) return null;

  // Only the first check to get here pauses and emails.
  const { data: updated } = await db.from('users')
    .update({ sending_paused_at: new Date().toISOString(), sending_paused_reason: reason })
    .eq('id', userId).is('sending_paused_at', null).select('id');
  if (!updated?.length) return null;
  console.warn(`[sendingHealth] paused ${userId}: ${reason}`);

  const { data: admins } = await db.from('users').select('email').eq('role', 'admin');
  const adminEmails = (admins || []).map((a: Row) => a.email).filter(Boolean);
  const name = user.display_name || user.full_name || user.email;

  try {
    await sendEmail(user.email, 'Your Waldo updates are paused', [
      `<p>Hi ${escapeHtml(String(name).split(' ')[0])},</p>`,
      `<p>We've paused sending from your Waldo account for now. ${escapeHtml(reason)}</p>`,
      '<p>Waldo sends everyone\'s updates from the same address, so when lots of emails bounce or get reported, it can stop everyone\'s updates from reaching inboxes.</p>',
      '<p>Usually it\'s an old or mistyped list. Check the email addresses on your Connections page, remove anyone who wouldn\'t expect to hear from you, then reply to this email and we\'ll turn sending back on.</p>',
    ].join('\n'), 'Waldo', { replyTo: adminEmails[0] });
  } catch (e) {
    console.error('[sendingHealth] could not email the sender:', (e as Error).message);
  }
  for (const to of adminEmails) {
    try {
      await sendEmail(to, `Sending paused: ${name}`, [
        `<p>Waldo paused sending for <b>${escapeHtml(name)}</b> (${escapeHtml(user.email)}).</p>`,
        `<p>${escapeHtml(reason)}</p>`,
        `<p>Resume them from the <a href="${SITE_URL}/AdminDashboard">admin dashboard</a> once it's sorted.</p>`,
      ].join('\n'), 'Waldo');
    } catch (e) {
      console.error('[sendingHealth] could not email an admin:', (e as Error).message);
    }
  }
  return reason;
}
