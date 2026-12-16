// Sends an update the user already posted to more of their people: anyone who
// hasn't had it yet, including people added after it went out.
//
// Body: { postId: string, action: 'list' }
//   → { people: [{ id, name, email, retry }] }  (retry: an earlier send failed)
// Body: { postId: string, action: 'send', connectionIds: string[] }
//   → { success, recipients }; emails go out in the background and join the
//   update's delivery report.
//
// Anyone who already has it (sent, delivered, delayed, complained, or still
// queued) is never sent it again. People whose earlier send failed or bounced
// can be retried.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { sendPhotoUpdate } from '../_shared/updates.ts';
import { PAUSED_MESSAGE } from '../_shared/sendingHealth.ts';
import { CONTACT_EMAILS_ENABLED } from '../_shared/plans.js';

// deno-lint-ignore no-explicit-any
declare const EdgeRuntime: { waitUntil(p: Promise<any>): void } | undefined;

const RETRYABLE = new Set(['failed', 'bounced', 'skipped']);
const MAX_PER_CALL = 500;

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

const nameOf = (c: Row) =>
  [c.first_name, c.last_name].filter(Boolean).join(' ') || c.connected_user_name || c.connected_user_email;

serve(async (req) => {
  // Emails to connections are switched off (plans.js).
  if (!CONTACT_EMAILS_ENABLED) return Response.json({ error: 'Email updates are off.' }, { status: 403 });
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const postId = typeof body.postId === 'string' ? body.postId : '';
    const action = body.action === 'send' ? 'send' : 'list';
    if (!postId) return Response.json({ error: 'Missing postId' }, { status: 400 });

    const db = getServiceClient();
    const { data: post } = await db.from('posts').select('*').eq('id', postId).maybeSingle();
    if (!post || post.created_by_id !== user.id || post.deleted_at) return Response.json({ error: 'Not found' }, { status: 404 });
    if (action === 'send' && user.sending_paused_at) return Response.json({ error: PAUSED_MESSAGE }, { status: 403 });

    const [{ data: connections, error: connError }, { data: rows, error: delError }] = await Promise.all([
      db.from('connections').select('*').eq('user_id', user.id),
      db.from('deliveries').select('connection_id, recipient_email, status').eq('post_id', postId).eq('kind', 'update'),
    ]);
    if (connError) throw connError;
    if (delError) throw delError;

    // Who already has it, by connection and by email (the same person can be
    // on the list twice).
    const hasIt = { ids: new Set<string>(), emails: new Set<string>() };
    const tried = { ids: new Set<string>(), emails: new Set<string>() };
    for (const r of rows || []) {
      const email = String(r.recipient_email || '').toLowerCase();
      const into = RETRYABLE.has(r.status) ? tried : hasIt;
      if (r.connection_id) into.ids.add(r.connection_id);
      if (email) into.emails.add(email);
    }

    const seen = new Set<string>();
    const eligible: Row[] = [];
    for (const c of (connections || []) as Row[]) {
      const email = String(c.connected_user_email || '').toLowerCase();
      if (!email || c.email_status === 'bounced' || c.email_status === 'complained') continue;
      if (hasIt.ids.has(c.id) || hasIt.emails.has(email) || seen.has(email)) continue;
      seen.add(email);
      eligible.push(c);
    }

    if (action === 'list') {
      const people = eligible
        .map((c) => ({
          id: c.id,
          name: nameOf(c),
          email: c.connected_user_email,
          retry: tried.ids.has(c.id) || tried.emails.has(String(c.connected_user_email).toLowerCase()),
        }))
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));
      return Response.json({ people });
    }

    const wanted: string[] = Array.isArray(body.connectionIds)
      ? body.connectionIds.filter((id: unknown) => typeof id === 'string')
      : [];
    if (!wanted.length) return Response.json({ error: 'Pick at least one person.' }, { status: 400 });
    if (wanted.length > MAX_PER_CALL) return Response.json({ error: `Up to ${MAX_PER_CALL} people at a time.` }, { status: 400 });
    const wantedSet = new Set(wanted);
    const recipients = eligible.filter((c) => wantedSet.has(c.id));
    if (!recipients.length) return Response.json({ error: 'Everyone you picked already has this update.' }, { status: 400 });

    // Count only people who are new to this update, not retries.
    const fresh = recipients.filter((c) =>
      !tried.ids.has(c.id) && !tried.emails.has(String(c.connected_user_email).toLowerCase()));
    const update: Row = { recipient_count: (post.recipient_count || 0) + fresh.length };
    if (Array.isArray(post.audience)) update.audience = [...new Set([...post.audience, ...recipients.map((c) => c.id)])];
    await db.from('posts').update(update).eq('id', postId);

    const work = (async () => {
      try {
        const summary = await sendPhotoUpdate(base44.asServiceRole.entities, user, post, recipients, { delayMs: 250 });
        console.log(`[addPhotoUpdateRecipients] post ${postId}:`, JSON.stringify(summary));
      } catch (e) {
        console.error(`[addPhotoUpdateRecipients] post ${postId} failed:`, (e as Error).message);
      }
    })();
    if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(work);
    else await work;

    return Response.json({ success: true, recipients: recipients.length });
  } catch (error) {
    console.error('[addPhotoUpdateRecipients]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
