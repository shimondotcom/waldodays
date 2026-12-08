// Who got the signed-in user's trip and photo updates.
//   {}                      -> { plan, summaries: { [locationEventId or postId]: summary } }  (for the lists)
//   { locationEventId }     -> { plan, summary, recipients, nudge }                (one trip)
//   { postId }              -> { plan, summary, recipients, nudge }                (one photo update)
// Free users see how many people it went to and any delivery problems
// (bounces, spam reports, failures), since delivery is never paywalled.
// Plus users also see delivered / seen per person and can nudge.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { freeView, markResolved, nudgePlan, recipientsFromRows, summarize } from '../_shared/deliveryReport.js';
import { canUse } from '../_shared/plans.js';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { locationEventId, postId } = await req.json().catch(() => ({}));
    const insights = canUse(user, 'delivery_insights');
    const plan = { plan: user.plan || 'free', insights };
    const db = getServiceClient();

    // The sender's current list: problems with people since removed, or whose
    // address was changed, no longer count (markResolved).
    const { data: connections, error: connError } = await db
      .from('connections').select('id, connected_user_email').eq('user_id', user.id);
    if (connError) throw connError;

    if (!locationEventId && !postId) {
      const { data: rows, error } = await db
        .from('deliveries')
        .select('location_event_id, post_id, connection_id, recipient_email, recipient_name, kind, status, error, sent_at, delivered_at, opened_at, created_date')
        .eq('sender_user_id', user.id)
        .order('created_date', { ascending: false })
        .limit(5000);
      if (error) throw error;
      // Leave out updates the user deleted.
      const { data: deletedPosts, error: deletedError } = await db
        .from('posts').select('id').eq('created_by_id', user.id).not('deleted_at', 'is', null);
      if (deletedError) throw deletedError;
      const deleted = new Set((deletedPosts || []).map((p: { id: string }) => p.id));
      const byEvent = new Map<string, typeof rows>();
      for (const row of rows) {
        if (row.post_id && deleted.has(row.post_id)) continue;
        const key = row.location_event_id || row.post_id;
        if (!byEvent.has(key)) byEvent.set(key, []);
        byEvent.get(key)!.push(row);
      }
      const summaries: Record<string, unknown> = {};
      for (const [eventId, eventRows] of byEvent) {
        const people = recipientsFromRows(eventRows);
        markResolved(people, connections);
        const summary = summarize(people);
        summaries[eventId] = insights ? summary : { ...freeView(summary, people), recipients: undefined };
      }
      return Response.json({ ...plan, summaries });
    }

    // One trip or post: it must be the user's own.
    const [table, column, id] = postId
      ? ['posts', 'post_id', postId]
      : ['location_events', 'location_event_id', locationEventId];
    const { data: item } = await db.from(table).select('*').eq('id', id).maybeSingle();
    if (!item || item.created_by_id !== user.id || item.deleted_at) return Response.json({ error: 'Not found' }, { status: 404 });

    const { data: rows, error } = await db.from('deliveries').select('*').eq(column, id);
    if (error) throw error;
    const people = recipientsFromRows(rows);
    markResolved(people, connections);
    const summary = summarize(people);

    if (!insights) {
      const view = freeView(summary, people);
      return Response.json({ ...plan, summary: { ...view, recipients: undefined }, recipients: view.recipients, nudge: null });
    }

    const nudge = nudgePlan(rows, people);
    return Response.json({
      ...plan,
      summary,
      recipients: people.sort((a, b) => String(a.name || a.email).localeCompare(String(b.name || b.email))),
      nudge: { allowed: nudge.allowed, reason: nudge.reason, count: nudge.targets.length },
    });
  } catch (error) {
    console.error('[getDeliveryReport]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
