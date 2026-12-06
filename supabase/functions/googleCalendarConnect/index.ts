// Connecting Google Calendar, in two steps from the browser:
//   { action: 'start', auto_share }  -> { auth_url } to send the user to Google
//   { action: 'finish', code, state } -> saves the connection and runs the first sync
// Google sends the user back to /google/callback (src/pages/GoogleCallback.jsx),
// which calls 'finish' while signed in, so the calendar is always linked to
// whoever is signed in, never to something in the URL.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { authorizationUrl, exchangeCode, revokeToken, syncConnection } from '../_shared/googleCalendar.ts';

const STATE_TTL_MS = 30 * 60 * 1000;

serve(async (req) => {
  try {
    const user = await createClientFromRequest(req).auth.me();
    if (!user) return Response.json({ error: 'Please sign in to Waldo first.' }, { status: 401 });
    if (!Deno.env.get('GOOGLE_CLIENT_ID')) {
      return Response.json({ error: 'Google Calendar isn\'t set up on this server yet.' }, { status: 503 });
    }
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    if (body.action === 'start') {
      await db.from('calendar_oauth_states').delete().lt('created_date', new Date(Date.now() - STATE_TTL_MS).toISOString());
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      const random = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      // The sharing choice rides along in the state so 'finish' can apply it.
      const state = `${random}.${body.auto_share === false ? 'r' : 'a'}`;
      const { error } = await db.from('calendar_oauth_states').insert({ state, user_id: user.id });
      if (error) throw new Error(error.message);
      return Response.json({ auth_url: authorizationUrl(state) });
    }

    if (body.action === 'finish') {
      const { code, state } = body;
      if (!code || !state) return Response.json({ error: 'Google didn\'t send the connection back. Please try again.' }, { status: 400 });
      const { data: saved } = await db.from('calendar_oauth_states').select('*').eq('state', state).maybeSingle();
      await db.from('calendar_oauth_states').delete().eq('state', state);
      if (!saved || saved.user_id !== user.id || Date.now() - Date.parse(saved.created_date) > STATE_TTL_MS) {
        return Response.json({ error: 'This link has expired. Please connect your calendar again.' }, { status: 400 });
      }

      const tokens = await exchangeCode(code);
      if (!tokens.has_calendar) {
        await revokeToken(tokens.refresh_token || tokens.access_token);
        return Response.json({
          error: 'Waldo needs to see your calendar events to find your trips. Please connect again and leave the calendar box ticked.',
        }, { status: 400 });
      }

      const { data: existing } = await db.from('calendar_connections').select('*').eq('user_id', user.id).maybeSingle();
      const row = {
        user_id: user.id,
        user_email: user.email,
        google_email: tokens.google_email,
        refresh_token: tokens.refresh_token || existing?.refresh_token || null,
        access_token: tokens.access_token,
        access_token_expires_at: tokens.access_token_expires_at,
        auto_share: !String(state).endsWith('.r'),
        status: 'active',
        last_error: null,
      };
      const { data: conn, error } = await db.from('calendar_connections')
        .upsert(row, { onConflict: 'user_id' }).select('*').single();
      if (error) throw new Error(error.message);

      let summary = null;
      let syncError = null;
      try {
        summary = await syncConnection(db, conn);
      } catch (err) {
        syncError = (err as Error).message;
      }
      return Response.json({ success: true, google_email: conn.google_email, summary, sync_error: syncError });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[googleCalendarConnect]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
