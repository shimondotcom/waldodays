// Scheduled (every 2 hours, see 20261205000001_google_calendar.sql): syncs every
// connected Google Calendar. Calendars whose access was removed are skipped
// until their owner connects again. Once billing is on, only subscribers'
// calendars sync.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { syncConnection } from '../_shared/googleCalendar.ts';
import { BILLING_ENABLED } from '../_shared/plans.js';

serve(async () => {
  const db = getServiceClient();
  const { data: connections, error } = await db.from('calendar_connections').select('*').neq('status', 'revoked');
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let toSync = connections || [];
  if (BILLING_ENABLED && toSync.length) {
    const { data: subscribers, error: usersError } = await db.from('users').select('id')
      .in('id', [...new Set(toSync.map((c) => c.user_id))]).eq('plan', 'plus');
    if (usersError) return Response.json({ error: usersError.message }, { status: 500 });
    const ok = new Set((subscribers || []).map((u) => u.id));
    toSync = toSync.filter((c) => ok.has(c.user_id));
  }

  const results = [];
  for (const conn of toSync) {
    try {
      results.push({ user_id: conn.user_id, ...(await syncConnection(db, conn)) });
    } catch (err) {
      console.error(`[syncGoogleCalendars] ${conn.user_id}:`, (err as Error).message);
      results.push({ user_id: conn.user_id, error: (err as Error).message });
    }
  }
  return Response.json({ success: true, synced: results.length, results });
}, { internal: true });
