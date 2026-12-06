// Scheduled (every 2 hours, see 20261205000001_google_calendar.sql): syncs every
// connected Google Calendar. Calendars whose access was removed are skipped
// until their owner connects again.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { syncConnection } from '../_shared/googleCalendar.ts';

serve(async () => {
  const db = getServiceClient();
  const { data: connections, error } = await db.from('calendar_connections').select('*').neq('status', 'revoked');
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results = [];
  for (const conn of connections || []) {
    try {
      // Counts only: each trip (with its event names) is saved on the connection.
      const { trips: _trips, ...counts } = await syncConnection(db, conn);
      results.push({ user_id: conn.user_id, ...counts });
    } catch (err) {
      console.error(`[syncGoogleCalendars] ${conn.user_id}:`, (err as Error).message);
      results.push({ user_id: conn.user_id, error: (err as Error).message });
    }
  }
  return Response.json({ success: true, synced: results.length, results });
}, { internal: true });
