// The Sunday-evening "How was your week?" email. Runs hourly (job
// waldo-weekly-reminder, 20261206000013_weekly_reminder.sql) and emails each
// Waldo user whose local time (users.timezone) is Sunday 18:00-18:59, unless:
//   - they have never opened the app (no users.timezone: the app saves it on
//     the first visit). That skips sign-ups nobody finished, such as bots and
//     accounts made by typing someone else's address, and old imported
//     accounts that never came back,
//   - they turned it off (users.weekly_reminder = false, Profile or the
//     one-click link in the email: functions/unsubscribeReminder),
//   - they already shared an update in the last 6 days,
//   - they already got one in the last 5 days (users.weekly_reminder_sent_at).
// People with nobody to send to get a variant that asks them to add people.
//
// Only the scheduler may call it. For testing, from SQL:
//   select public.waldo_call_function('sendWeeklyReminders', '{"dryRun":true}');
//   select public.waldo_call_function('sendWeeklyReminders', '{"userId":"<users.id>","force":true}');
// dryRun lists who would get it now; force sends to one user whatever the
// day, time or recent posts (it still respects the off switch).
import { getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { weeklyReminderEmail } from '../_shared/emailTemplates.js';
import { CONTACT_EMAILS_ENABLED, connectionLimit } from '../_shared/plans.js';
import { reminderUnsubscribeUrl } from '../_shared/reminderToken.ts';

const SEND_DAY = 'Sun';
const SEND_HOUR = 18;
const POSTED_WITHIN_DAYS = 6;
const RESEND_AFTER_DAYS = 5;
const DAY_MS = 24 * 3600e3;

function localDayAndHour(timezone: string | null, now: Date): { day: string; hour: number } {
  let tz = 'UTC';
  if (timezone) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone });
      tz = timezone;
    } catch {
      // Unknown zone: fall back to UTC.
    }
  }
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(now);
  return {
    day: parts.find((p) => p.type === 'weekday')?.value ?? '',
    hour: Number(parts.find((p) => p.type === 'hour')?.value ?? -1),
  };
}

serve(async (req) => {
  // The reminder asks people to email their connections, which is switched off (plans.js).
  if (!CONTACT_EMAILS_ENABLED) return Response.json({ sent: 0, skipped: 'contact emails are off' });
  try {
    const body = await req.json().catch(() => ({}));
    const dryRun = body.dryRun === true;
    const force = body.force === true && typeof body.userId === 'string';
    const db = getServiceClient();
    const now = new Date();

    let query = db.from('users').select('*').eq('weekly_reminder', true).is('sending_paused_at', null);
    if (force) query = query.eq('id', body.userId);
    const { data: users, error } = await query;
    if (error) throw error;

    const summary = { checked: 0, sent: 0, failed: 0, would_send: [] as string[] };
    for (const user of users || []) {
      if (user.deleted || user.disabled || !user.email) continue;
      if (!user.timezone && !force) continue; // never opened the app
      summary.checked++;

      if (!force) {
        const { day, hour } = localDayAndHour(user.timezone, now);
        if (day !== SEND_DAY || hour !== SEND_HOUR) continue;
        if (user.weekly_reminder_sent_at && now.getTime() - Date.parse(user.weekly_reminder_sent_at) < RESEND_AFTER_DAYS * DAY_MS) continue;
        const { count: recentPosts, error: postsError } = await db.from('posts')
          .select('id', { count: 'exact', head: true })
          .eq('created_by_id', user.id)
          .is('deleted_at', null)
          .gte('created_date', new Date(now.getTime() - POSTED_WITHIN_DAYS * DAY_MS).toISOString());
        if (postsError) throw postsError;
        if ((recentPosts ?? 0) > 0) continue;
      }

      // People an update would reach right now.
      const { data: connections, error: connError } = await db.from('connections')
        .select('connected_user_email, email_status')
        .eq('user_id', user.id);
      if (connError) throw connError;
      const reachable = (connections || []).filter((c) =>
        c.connected_user_email && c.email_status !== 'bounced' && c.email_status !== 'complained').length;
      const recipientCount = Math.min(reachable, connectionLimit(user));

      if (dryRun) {
        summary.would_send.push(`${user.id} (${recipientCount} people)`);
        continue;
      }

      const { data: lastPosts } = await db.from('posts')
        .select('id, recipient_count').eq('created_by_id', user.id).is('deleted_at', null)
        .order('created_date', { ascending: false }).limit(1);
      const lastPost = lastPosts?.[0] || null;
      let seen = 0;
      if (lastPost) {
        const { count } = await db.from('deliveries')
          .select('id', { count: 'exact', head: true })
          .eq('post_id', lastPost.id).not('opened_at', 'is', null);
        seen = count ?? 0;
      }

      const name = String(user.display_name || user.full_name || '').trim();
      const message = weeklyReminderEmail({
        firstName: name.split(/\s+/)[0] || '',
        recipientCount,
        lastPost: lastPost ? { recipient_count: lastPost.recipient_count, seen } : null,
        siteUrl: SITE_URL,
      });
      try {
        await sendEmail(user.email, message.subject, message.html, 'Waldo', {
          campaign: 'weekly_reminder',
          preheader: message.preheader,
          unsubscribeUrl: await reminderUnsubscribeUrl(user.id),
          reason: "You're getting this because you have a Waldo account.",
        });
        await db.from('users').update({ weekly_reminder_sent_at: now.toISOString() }).eq('id', user.id);
        summary.sent++;
      } catch (e) {
        console.error(`[sendWeeklyReminders] ${user.id}:`, (e as Error).message);
        summary.failed++;
      }
    }

    return Response.json(summary);
  } catch (error) {
    console.error('[sendWeeklyReminders]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}, { internal: true });
