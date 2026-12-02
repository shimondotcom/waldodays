// Who got the signed-in user's trip updates.
//   {}                      -> { plan, summaries: { [locationEventId]: summary } }  (for the trip list)
//   { locationEventId }     -> { plan, summary, recipients, nudge }                (one trip)
// Free users see how many people it went to and any delivery problems
// (bounces, spam reports, failures), since delivery is never paywalled.
// Plus users also see delivered / seen per person and can nudge.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { freeView, nudgePlan, recipientsFromRows, summarize } from '../_shared/deliveryReport.js';
import { canUse } from '../_shared/plans.js';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { locationEventId } = await req.json().catch(() => ({}));
    const insights = canUse(user, 'delivery_insights');
    const plan = { plan: user.plan || 'free', insights };
    const db = getServiceClient();

    if (!locationEventId) {
      const { data: rows, error } = await db
        .from('deliveries')
        .select('location_event_id, connection_id, recipient_email, recipient_name, kind, status, error, sent_at, delivered_at, opened_at, created_date')
        .eq('sender_user_id', user.id)
        .order('created_date', { ascending: false })
        .limit(5000);
      if (error) throw error;
      const byEvent = new Map<string, typeof rows>();
      for (const row of rows) {
        if (!byEvent.has(row.location_event_id)) byEvent.set(row.location_event_id, []);
        byEvent.get(row.location_event_id)!.push(row);
      }
      const summaries: Record<string, unknown> = {};
      for (const [eventId, eventRows] of byEvent) {
        const people = recipientsFromRows(eventRows);
        const summary = summarize(people);
        summaries[eventId] = insights ? summary : { ...freeView(summary, people), recipients: undefined };
      }
      return Response.json({ ...plan, summaries });
    }

    // One trip: it must be the user's own.
    const { data: event } = await db.from('location_events').select('id, created_by_id').eq('id', locationEventId).maybeSingle();
    if (!event || event.created_by_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 });

    const { data: rows, error } = await db.from('deliveries').select('*').eq('location_event_id', locationEventId);
    if (error) throw error;
    const people = recipientsFromRows(rows);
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
