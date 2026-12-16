// Creates a photo update ("what happened this week") and emails it to the
// signed-in user's people: everyone, or the connections they picked. It can
// also be posted to groups the user is in, where members see it in Updates
// (group posts aren't emailed to members).
//
// Body: { caption?: string, images?: string[], connectionIds?: string[], groupIds?: string[] }
//   images: public URLs of photos the user uploaded (uploads bucket, own folder)
//   connectionIds: omit for everyone; [] for nobody by email (needs groupIds)
//   groupIds: groups to post it in (active memberships only)
// Returns { postId, recipients } right away; the emails go out in the
// background and the delivery report fills in as they do.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { sendPhotoUpdate } from '../_shared/updates.ts';
import { PAUSED_MESSAGE } from '../_shared/sendingHealth.ts';
import { CONTACT_EMAILS_ENABLED } from '../_shared/plans.js';

const MAX_IMAGES = 10;
const MAX_CAPTION = 2000;
// Keeps Waldo a place for personal updates, not bulk mail, and protects the
// sending domain's reputation.
const MAX_POSTS_PER_DAY = 5;

const SUPABASE_URL = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');

// A photo the user uploaded is a public URL in the uploads bucket, in their own
// folder: .../storage/v1/object/public/uploads/<auth id>/<uuid>.<ext>. The
// browser may use the project's custom domain (auth.waldo.community) rather
// than SUPABASE_URL, so only the path is checked, and the URL is rebuilt on
// SUPABASE_URL: whatever host was sent, emails only ever show Waldo's storage.
// Returns null if any URL isn't one of the user's uploads.
function ownUploadUrls(urls: string[], authId: string): string[] | null {
  const own = new RegExp(`^/storage/v1/object/public/uploads/${authId}/[A-Za-z0-9-]+\\.[a-z0-9]+$`);
  const out: string[] = [];
  for (const raw of urls) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' || !own.test(url.pathname)) return null;
    out.push(`${SUPABASE_URL}${url.pathname}`);
  }
  return out;
}

// deno-lint-ignore no-explicit-any
declare const EdgeRuntime: { waitUntil(p: Promise<any>): void } | undefined;

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.sending_paused_at) return Response.json({ error: PAUSED_MESSAGE }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const caption = typeof body.caption === 'string' ? body.caption.trim() : '';
    const rawImages: string[] = Array.isArray(body.images) ? body.images.filter((u: unknown) => typeof u === 'string') : [];
    const connectionIds: string[] | null = Array.isArray(body.connectionIds)
      ? body.connectionIds.filter((id: unknown) => typeof id === 'string')
      : null;

    const groupIds: string[] = Array.isArray(body.groupIds)
      ? [...new Set(body.groupIds.filter((id: unknown) => typeof id === 'string') as string[])]
      : [];

    if (!caption && !rawImages.length) return Response.json({ error: 'Add a photo or write something first.' }, { status: 400 });
    if (caption.length > MAX_CAPTION) return Response.json({ error: `Keep it under ${MAX_CAPTION} characters.` }, { status: 400 });
    if (rawImages.length > MAX_IMAGES) return Response.json({ error: `Up to ${MAX_IMAGES} photos per update.` }, { status: 400 });

    // Only photos this user uploaded to Waldo, so nobody can send arbitrary
    // images from the Waldo domain.
    const images = ownUploadUrls(rawImages, user.auth_id);
    if (!images) {
      return Response.json({ error: 'Photos must be uploaded to Waldo.' }, { status: 400 });
    }

    const db = getServiceClient();

    // Deleted updates count too (posts.deleted_at), so deleting and re-sending
    // doesn't get around the limit.
    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const { count, error: countError } = await db
      .from('posts').select('id', { count: 'exact', head: true })
      .eq('created_by_id', user.id).gte('created_date', since);
    if (countError) throw countError;
    if ((count ?? 0) >= MAX_POSTS_PER_DAY) {
      return Response.json({ error: `You can send up to ${MAX_POSTS_PER_DAY} updates a day. Try again tomorrow.` }, { status: 429 });
    }

    if (groupIds.length) {
      const { data: memberships, error: memberError } = await db
        .from('group_members').select('group_id')
        .eq('user_id', user.id).eq('status', 'active').in('group_id', groupIds);
      if (memberError) throw memberError;
      if ((memberships || []).length !== groupIds.length) {
        return Response.json({ error: "You can only post in groups you're a member of." }, { status: 403 });
      }
    }

    // deno-lint-ignore no-explicit-any
    let recipients: any[] = [];
    // Emails to connections are off (plans.js): an update can only go to groups.
    if (!CONTACT_EMAILS_ENABLED && !groupIds.length) {
      return Response.json({ error: 'Email updates are off. Post it in a group instead.' }, { status: 400 });
    }
    if (CONTACT_EMAILS_ENABLED && (!connectionIds || connectionIds.length)) {
      let query = db.from('connections').select('*').eq('user_id', user.id);
      if (connectionIds) query = query.in('id', connectionIds);
      const { data: connections, error: connError } = await query;
      if (connError) throw connError;
      recipients = connections.filter((c) => c.connected_user_email);
    }
    if (!recipients.length && !groupIds.length) {
      return Response.json({
        error: connectionIds?.length === 0 ? 'Pick at least one person or group.' : 'Add some people on the Connections page first.',
      }, { status: 400 });
    }

    const { data: post, error: postError } = await db.from('posts').insert({
      caption: caption || null,
      images,
      audience: CONTACT_EMAILS_ENABLED ? connectionIds : [],
      status: recipients.length ? 'sending' : 'sent',
      sent_at: recipients.length ? null : new Date().toISOString(),
      recipient_count: recipients.length,
      created_by: user.email,
      created_by_id: user.id,
    }).select('*').single();
    if (postError) throw postError;

    if (groupIds.length) {
      const { error: groupError } = await db.from('post_groups')
        .insert(groupIds.map((groupId) => ({ post_id: post.id, group_id: groupId })));
      if (groupError) {
        await db.from('posts').delete().eq('id', post.id);
        throw groupError;
      }
    }

    if (!recipients.length) {
      return Response.json({ success: true, postId: post.id, recipients: 0, groups: groupIds.length });
    }

    const work = (async () => {
      try {
        const summary = await sendPhotoUpdate(base44.asServiceRole.entities, user, post, recipients, { delayMs: 250 });
        console.log(`[sendPhotoUpdate] post ${post.id}:`, JSON.stringify(summary));
      } catch (e) {
        console.error(`[sendPhotoUpdate] post ${post.id} failed:`, (e as Error).message);
      } finally {
        await db.from('posts').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', post.id);
      }
    })();

    if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) {
      EdgeRuntime.waitUntil(work);
    } else {
      await work;
    }

    return Response.json({ success: true, postId: post.id, recipients: recipients.length, groups: groupIds.length });
  } catch (error) {
    console.error('[sendPhotoUpdate]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
