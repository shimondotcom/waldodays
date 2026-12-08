// Plus: re-sends a trip or photo update ({ locationEventId } or { postId }), once, to the people who haven't opened it
// ("In case you missed it: ..."). Allowed from 12 hours to 14 days after the
// update went out. See nudgePlan in _shared/deliveryReport.js.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { nudgePlan, recipientsFromRows } from '../_shared/deliveryReport.js';
import { canUse } from '../_shared/plans.js';
import { sendPhotoUpdate, sendTripUpdate } from '../_shared/updates.ts';
import { PAUSED_MESSAGE } from '../_shared/sendingHealth.ts';

const REASONS: Record<string, string> = {
  already_nudged: 'You already nudged people about this update.',
  not_sent: "This update hasn't gone out yet.",
  too_soon: 'You can nudge 12 hours after the update goes out.',
  too_old: 'This update is more than two weeks old.',
  everyone_seen: 'Everyone has already seen it.',
};

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.sending_paused_at) return Response.json({ error: PAUSED_MESSAGE }, { status: 403 });
    if (!canUse(user, 'delivery_insights')) {
      return Response.json({ error: 'Nudges are part of Waldo Plus.' }, { status: 403 });
    }

    const { locationEventId, postId } = await req.json().catch(() => ({}));
    if (!locationEventId && !postId) return Response.json({ error: 'Missing locationEventId or postId' }, { status: 400 });

    const db = getServiceClient();
    const [table, column, id] = postId
      ? ['posts', 'post_id', postId]
      : ['location_events', 'location_event_id', locationEventId];
    const { data: item } = await db.from(table).select('*').eq('id', id).maybeSingle();
    if (!item || item.created_by_id !== user.id || item.deleted_at) return Response.json({ error: 'Not found' }, { status: 404 });
    if (!postId && item.visibility === 'private') return Response.json({ error: 'This trip is private.' }, { status: 400 });

    const { data: rows, error } = await db.from('deliveries').select('*').eq(column, id);
    if (error) throw error;
    const plan = nudgePlan(rows, recipientsFromRows(rows));
    if (!plan.allowed) return Response.json({ error: REASONS[plan.reason!] || 'Not available' }, { status: 400 });

    // Send to their current connection rows (people who unsubscribed since are gone).
    const ids = plan.targets.map((t: { connection_id: string }) => t.connection_id);
    const { data: connections, error: connError } = await db
      .from('connections').select('*').eq('user_id', user.id).in('id', ids).eq('email_status', 'ok');
    if (connError) throw connError;
    if (!connections.length) return Response.json({ error: REASONS.everyone_seen }, { status: 400 });

    const send = postId ? sendPhotoUpdate : sendTripUpdate;
    const summary = await send(base44.asServiceRole.entities, user, item, connections, { kind: 'nudge', delayMs: 100 });
    return Response.json({ success: true, ...summary });
  } catch (error) {
    console.error('[nudgeUnread]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
