// Scheduled (every 2 hours, see 20261205000001_google_calendar.sql): syncs
// everyone with a connected Google Calendar, all their accounts together.
// Accounts whose access was removed are skipped until their owner connects
// them again.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { syncUser } from '../_shared/googleCalendar.ts';

serve(async () => {
  const db = getServiceClient();
  const { data: connections, error } = await db.from('calendar_connections').select('*').neq('status', 'revoked');
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results = [];
  for (const userId of new Set((connections || []).map((c) => c.user_id as string))) {
    try {
      results.push({ user_id: userId, ...(await syncUser(db, userId)) });
    } catch (err) {
      console.error(`[syncGoogleCalendars] ${userId}:`, (err as Error).message);
      results.push({ user_id: userId, error: (err as Error).message });
    }
  }
  return Response.json({ success: true, synced: results.length, results });
}, { internal: true });
