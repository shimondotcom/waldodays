// The signed-in user's Google Calendar connections (one per Google account):
//   { action: 'status' }                  -> { connected, accounts: [{ id, google_email, status, last_error }],
//                                              google_email, auto_share, status, ... }
//   { action: 'sync' }                    -> syncs all their accounts now, returns what changed
//   { action: 'settings', auto_share }    -> share found trips automatically, or review first (all accounts)
//   { action: 'disconnect', id? }         -> revokes Waldo's access to that account (all of them
//                                            without an id); trips already added stay
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { revokeToken, syncUser } from '../_shared/googleCalendar.ts';

serve(async (req) => {
  try {
    const user = await createClientFromRequest(req).auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));
    const { data: rows } = await db.from('calendar_connections').select('*').eq('user_id', user.id).order('created_date');
    const conns = rows || [];

    if (body.action === 'status' || !body.action) {
      if (!conns.length) return Response.json({ connected: false, available: !!Deno.env.get('GOOGLE_CLIENT_ID') });
      const working = conns.filter((c) => c.status !== 'revoked');
      // The latest check of any account (they're checked together).
      const latest = conns.reduce((a, c) => (!a || (c.last_synced_at || '') > (a.last_synced_at || '') ? c : a), null);
      return Response.json({
        connected: true,
        available: true,
        accounts: conns.map((c) => ({
          id: c.id,
          google_email: c.google_email,
          status: c.status,
          last_error: c.status === 'active' ? null : c.last_error,
        })),
        google_email: conns[0].google_email,
        auto_share: conns[0].auto_share,
        // 'revoked' only when no account can be read any more.
        status: working.length ? 'active' : 'revoked',
        last_synced_at: latest?.last_synced_at || null,
        last_summary: latest?.last_summary || null,
        last_error: conns.find((c) => c.status !== 'active')?.last_error || null,
      });
    }

    if (!conns.length) return Response.json({ error: 'Google Calendar isn\'t connected.' }, { status: 400 });

    if (body.action === 'sync') {
      // At most once a minute from the button.
      const last = Math.max(...conns.map((c) => (c.last_synced_at ? Date.parse(c.last_synced_at) : 0)));
      if (Date.now() - last < 60_000 && conns.every((c) => c.status === 'active')) {
        return Response.json({ success: true, summary: null, recent: true });
      }
      try {
        const summary = await syncUser(db, user.id);
        return Response.json({ success: true, summary });
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 502 });
      }
    }

    if (body.action === 'settings') {
      const auto_share = body.auto_share !== false;
      await db.from('calendar_connections').update({ auto_share }).eq('user_id', user.id);
      return Response.json({ success: true, auto_share });
    }

    if (body.action === 'disconnect') {
      const gone = body.id ? conns.filter((c) => c.id === body.id) : conns;
      if (!gone.length) return Response.json({ error: 'That account isn\'t connected.' }, { status: 404 });
      for (const conn of gone) {
        await revokeToken(conn.refresh_token || conn.access_token);
        await db.from('calendar_connections').delete().eq('id', conn.id);
      }
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[googleCalendar]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
