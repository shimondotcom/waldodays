// Sends a trip update ("Maya is in Lisbon") or a photo update (public.posts)
// to a user's connections and records every attempt in public.deliveries, so
// the sender can see who got it (functions/getDeliveryReport). Used by
// checkDailyArrivals (the daily arrivals job), sendLocationNotifications,
// sendPhotoUpdate and nudgeUnread.
//
// Recording never blocks sending: if the deliveries table can't be written,
// the email still goes out.
import { getServiceClient } from './compat.ts';
import { escapeHtml, renderStoredTemplate, sendEmail, SITE_URL } from './email.js';
import { formatDateRange, formatDuration, greetingName, photoUpdateEmail } from './emailTemplates.js';
import { contactTranslator, emailTranslator } from './emailTranslator.js';
import { CONTACT_EMAILS_ENABLED, TRIP_EMAILS_ENABLED, connectionLimit } from './plans.js';
import { isSendingPaused } from './sendingHealth.ts';
import { emailUsage, QUOTA_MESSAGE } from './emailQuota.ts';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export type SendSummary = { sent: number; failed: number; digest: number; skipped: number };

async function record(insert: Row): Promise<string | null> {
  try {
    const { data, error } = await getServiceClient().from('deliveries').insert(insert).select('id').single();
    if (error) throw error;
    return data.id;
  } catch (e) {
    console.error('[updates] could not record delivery:', (e as Error).message);
    return null;
  }
}

async function patch(id: string | null, fields: Row) {
  if (!id) return;
  const { error } = await getServiceClient().from('deliveries').update(fields).eq('id', id);
  if (error) console.error('[updates] could not update delivery:', error.message);
}

/** The connected person's users row, or null when they don't use Waldo. */
async function connectedUser(entities: Row, connection: Row): Promise<Row | null> {
  if (!connection.connected_user_id) return null;
  try {
    const rows = await entities.User.filter({ id: connection.connected_user_id });
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

type Message = { subject: string; html: string; preheader?: string };

/**
 * Emails one update to each connection and records every attempt.
 * `subject` is the deliveries reference ({ location_event_id } or { post_id }).
 * `render` builds the message for one recipient.
 */
async function deliver(
  entities: Row,
  owner: Row,
  connections: Row[],
  opts: {
    subject: Row;
    kind: 'update' | 'nudge';
    enabled: boolean;
    useDigest: boolean;
    /** Only in English so far (photo updates). */
    englishOnly?: boolean;
    reason: (translator: Row) => string;
    delayMs?: number;
    render: (recipientName: string, unsubscribeUrl: string, connection: Row, translator: Row) => Promise<Message> | Message;
  },
): Promise<SendSummary> {
  const summary: SendSummary = { sent: 0, failed: 0, digest: 0, skipped: 0 };
  // This kind of email is switched off (plans.js). Nothing is sent or recorded.
  if (!opts.enabled) return summary;
  // Free plan (once billing is on): only the first people added get updates,
  // so an ended subscription doesn't keep a big list going.
  const limit = connectionLimit(owner);
  if (connections.length > limit) {
    connections = [...connections]
      .sort((a, b) => String(a.created_date ?? '').localeCompare(String(b.created_date ?? '')))
      .slice(0, limit);
  }
  const userName = owner.display_name || owner.full_name || owner.email;

  // Spam safeguard (_shared/sendingHealth.ts): checked before sending and
  // every few emails, so a pause stops a big send part-way. People not sent
  // to are recorded as skipped and can be sent it later.
  let paused = await isSendingPaused(owner.id).catch(() => false);
  let index = 0;

  // Waldo Pro volume: emails left this month (null = no monthly cap).
  let remaining = (await emailUsage(owner)).remaining;

  for (const connection of connections) {
    const recipientEmail = connection.connected_user_email;
    if (!recipientEmail) continue;
    if (!paused && ++index % 20 === 0) paused = await isSendingPaused(owner.id).catch(() => false);
    const recipientName = greetingName(connection.first_name || connection.connected_user_name, recipientEmail);
    const base = {
      ...opts.subject,
      sender_user_id: owner.id,
      connection_id: connection.id,
      recipient_email: recipientEmail,
      recipient_name: [connection.first_name, connection.last_name].filter(Boolean).join(' ') || connection.connected_user_name || null,
      kind: opts.kind,
      channel: 'email',
    };

    if (paused) {
      await record({ ...base, status: 'skipped', error: 'Not sent: sending is paused on your account.' });
      summary.skipped++;
      continue;
    }

    if (remaining !== null && remaining <= 0) {
      await record({ ...base, status: 'skipped', error: QUOTA_MESSAGE });
      summary.skipped++;
      continue;
    }

    if (connection.email_status === 'bounced' || connection.email_status === 'complained') {
      await record({
        ...base,
        status: 'skipped',
        error: connection.email_status === 'bounced'
          ? 'This address bounced before. Check the email address.'
          : 'They marked an earlier update as spam.',
      });
      summary.skipped++;
      continue;
    }

    const recipient = await connectedUser(entities, connection);
    if (opts.kind === 'update' && opts.useDigest) {
      // Their digest preference: 'daily' / 'weekly'.
      const freq = recipient?.notification_frequency;
      if (freq && freq !== 'instant') {
        await record({ ...base, status: 'digest', error: `Gets a ${freq} digest` });
        summary.digest++;
        continue;
      }
    }

    let token = connection.unsubscribe_token;
    if (!token) {
      token = crypto.randomUUID();
      await entities.Connection.update(connection.id, { unsubscribe_token: token });
    }
    const unsubscribeUrl = `${SITE_URL}/Unsubscribe?token=${token}`;
    const oneClickUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/unsubscribeConnection?token=${token}`;

    const translator = opts.englishOnly ? emailTranslator('en') : contactTranslator(recipient, owner);
    const deliveryId = await record({ ...base, status: 'queued' });
    try {
      const message = await opts.render(recipientName, unsubscribeUrl, connection, translator);
      // Sent in the poster's name with replies going to them: it reads as a
      // personal note (better inbox placement) and replies reach the friend.
      const result = await sendEmail(recipientEmail, message.subject, message.html, translator.t('{name} via Waldo', { name: userName }), {
        translator,
        replyTo: owner.email,
        preheader: message.preheader,
        unsubscribeUrl,
        oneClickUrl,
        reason: opts.reason(translator),
        campaign: `${opts.subject.post_id ? 'photo_update' : 'trip_update'}${opts.kind === 'nudge' ? '_nudge' : ''}`,
      });
      await patch(deliveryId, { status: 'sent', provider_id: result?.id ?? null, sent_at: new Date().toISOString() });
      summary.sent++;
      if (remaining !== null) remaining--;
    } catch (e) {
      const message = (e as Error).message || 'Send failed';
      console.error(`[updates] failed to send to ${recipientEmail}:`, message);
      await patch(deliveryId, { status: 'failed', error: message.slice(0, 500) });
      summary.failed++;
    }

    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
  }

  return summary;
}

/**
 * @param entities  base44.asServiceRole.entities
 * @param owner     the users row of the person who posted the trip
 * @param event     the location_events row
 * @param connections the owner's connections to send to
 * @param opts.kind 'update' (first send) or 'nudge' ("in case you missed it")
 * @param opts.delayMs pause between emails (Resend rate limits)
 */
export async function sendTripUpdate(
  entities: Row,
  owner: Row,
  event: Row,
  connections: Row[],
  opts: { kind?: 'update' | 'nudge'; delayMs?: number } = {},
): Promise<SendSummary> {
  const kind = opts.kind ?? 'update';
  const userName = owner.display_name || owner.full_name || owner.email;
  const profileUrl = owner.username ? `${SITE_URL}/u/${encodeURIComponent(owner.username)}` : SITE_URL;
  const primaryImage = event.images?.length ? event.images[0] : (event.image_url || '');

  return deliver(entities, owner, connections, {
    subject: { location_event_id: event.id },
    kind,
    // Arrival emails are on; "in case you missed it" nudges stay with the other contact emails.
    enabled: kind === 'nudge' ? CONTACT_EMAILS_ENABLED : TRIP_EMAILS_ENABLED,
    useDigest: true,
    delayMs: opts.delayMs,
    reason: ({ t }) => t("You're getting this because {name} shares their travels with you on Waldo.", { name: escapeHtml(userName) }),
    render: async (recipientName, unsubscribeUrl, _connection, translator) => {
      const { t } = translator;
      const duration = formatDuration(event.start_date, event.end_date, translator);
      const dateRange = formatDateRange(event.start_date, event.end_date, translator);
      const rendered = await renderStoredTemplate(entities, 'location_update_email', {
        recipient_name: recipientName || t('there'),
        user_name: userName,
        city: event.city || '',
        country: translator.countryName(event.country_code, event.country || ''),
        url: profileUrl,
        unsubscribe_url: unsubscribeUrl,
        duration,
        date_range: dateRange,
        image_url: primaryImage,
      }, translator);
      return {
        subject: kind === 'nudge' ? t('In case you missed it: {subject}', { subject: rendered.subject }) : rendered.subject,
        html: rendered.html,
        preheader: `${dateRange}${duration ? ' · ' + duration : ''}`,
      };
    },
  });
}

/**
 * Sends a photo update (public.posts row) to the given connections. Photo
 * updates skip the daily/weekly digest (those summarise trips only), so
 * everyone picked gets it straight away.
 */
export async function sendPhotoUpdate(
  entities: Row,
  owner: Row,
  post: Row,
  connections: Row[],
  opts: { kind?: 'update' | 'nudge'; delayMs?: number } = {},
): Promise<SendSummary> {
  const kind = opts.kind ?? 'update';
  const userName = owner.display_name || owner.full_name || owner.email;
  const profileUrl = owner.username ? `${SITE_URL}/u/${encodeURIComponent(owner.username)}` : '';
  // Recipients who already use Waldo don't need the "try Waldo" pitch.
  const emails = [...new Set(connections.map((c) => String(c.connected_user_email || '').toLowerCase()).filter(Boolean))];
  const waldoUsers = new Set<string>();
  for (let i = 0; i < emails.length; i += 100) {
    const rows = await entities.User.filter({ email: { $in: emails.slice(i, i + 100) } });
    for (const u of rows || []) if (!u.deleted) waldoUsers.add(String(u.email).toLowerCase());
  }
  return deliver(entities, owner, connections, {
    subject: { post_id: post.id },
    kind,
    enabled: CONTACT_EMAILS_ENABLED,
    useDigest: false,
    englishOnly: true,
    delayMs: opts.delayMs,
    reason: () => `You're getting this because ${escapeHtml(userName)} shares updates with you on Waldo.`,
    render: (recipientName, _unsubscribeUrl, connection) => photoUpdateEmail({
      userName,
      recipientName,
      caption: post.caption,
      images: Array.isArray(post.images) ? post.images : [],
      profileUrl,
      kind,
      replyTo: owner.email,
      isWaldoUser: !!connection.connected_user_id || waldoUsers.has(String(connection.connected_user_email || '').toLowerCase()),
      updatesUrl: `${SITE_URL}/Updates`,
    }),
  });
}
