// The signed-in user's Google Calendar connection:
//   { action: 'status' }                  -> { connected, google_email, auto_share, ... }
//   { action: 'sync' }                    -> runs a sync now, returns what changed
//   { action: 'settings', auto_share }    -> share found trips automatically, or review first
//   { action: 'disconnect' }              -> revokes Waldo's access; trips already added stay
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { revokeToken, syncConnection } from '../_shared/googleCalendar.ts';

serve(async (req) => {
  try {
    const user = await createClientFromRequest(req).auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));
    const { data: conn } = await db.from('calendar_connections').select('*').eq('user_id', user.id).maybeSingle();

    if (body.action === 'status' || !body.action) {
      if (!conn) return Response.json({ connected: false, available: !!Deno.env.get('GOOGLE_CLIENT_ID') });
      return Response.json({
        connected: true,
        available: true,
        google_email: conn.google_email,
        auto_share: conn.auto_share,
        status: conn.status,
        last_synced_at: conn.last_synced_at,
        last_error: conn.status === 'active' ? null : conn.last_error,
        last_summary: conn.last_summary || null,
      });
    }

    if (!conn) return Response.json({ error: 'Google Calendar isn\'t connected.' }, { status: 400 });

    if (body.action === 'sync') {
      // At most once a minute from the button.
      if (conn.last_synced_at && Date.now() - Date.parse(conn.last_synced_at) < 60_000 && conn.status === 'active') {
        return Response.json({ success: true, summary: null, recent: true });
      }
      try {
        const summary = await syncConnection(db, conn);
        return Response.json({ success: true, summary });
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 502 });
      }
    }

    if (body.action === 'settings') {
      const auto_share = body.auto_share !== false;
      await db.from('calendar_connections').update({ auto_share }).eq('id', conn.id);
      return Response.json({ success: true, auto_share });
    }

    if (body.action === 'disconnect') {
      await revokeToken(conn.refresh_token || conn.access_token);
      await db.from('calendar_connections').delete().eq('id', conn.id);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[googleCalendar]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
