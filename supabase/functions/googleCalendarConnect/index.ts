// Google Calendar, from the browser. Google sends people back to
// /google/callback (src/pages/GoogleCallback.jsx) after each 'start'.
//
// Connecting a calendar to the signed-in account:
//   { action: 'start', auto_share, login_hint? } -> { auth_url } to send the user to Google
//      (another Google account adds a calendar; the same one refreshes it)
//   { action: 'finish', code, state } -> saves the connection and runs the first sync
//   'finish' runs while signed in, so the calendar is always linked to whoever
//   is signed in, never to something in the URL.
//
// Signing up / signing in with Google (no Waldo session needed). The calendar
// is optional: `calendar: true` also asks for it in the same step.
//   { action: 'signin_start', calendar? }    -> { auth_url }
//   { action: 'signin_finish', code, state } -> { token_hash, calendar_connected } for
//      supabase.auth.verifyOtp({ type: 'magiclink', token_hash }) in the browser
//   The Waldo account is the one with the Google account's verified email
//   address; it's created if there isn't one yet. If Google returns calendar
//   access (asked for now, or granted before), the calendar is connected too;
//   if not, any existing connection is left as it is.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { authorizationUrl, CALENDAR_SIGN_IN_SCOPES, exchangeCode, revokeToken, SIGN_IN_SCOPES, syncUser } from '../_shared/googleCalendar.ts';

const STATE_TTL_MS = 30 * 60 * 1000;
const SIGN_IN_MARK = '.s';

const NEEDS_CALENDAR = 'Waldo needs to see your calendar events to find your trips. Please try again and leave the calendar box ticked.';

serve(async (req) => {
  try {
    if (!Deno.env.get('GOOGLE_CLIENT_ID')) {
      return Response.json({ error: 'Google sign-in isn\'t set up on this server yet.' }, { status: 503 });
    }
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    const newState = async (userId: string | null, suffix: string) => {
      await db.from('calendar_oauth_states').delete().lt('created_date', new Date(Date.now() - STATE_TTL_MS).toISOString());
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      const random = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const state = `${random}${suffix}`;
      const { error } = await db.from('calendar_oauth_states').insert({ state, user_id: userId });
      if (error) throw new Error(error.message);
      return state;
    };

    // Takes a state from the table (one use only). Null if unknown or expired.
    const takeState = async (state: string) => {
      const { data: saved } = await db.from('calendar_oauth_states').select('*').eq('state', state).maybeSingle();
      await db.from('calendar_oauth_states').delete().eq('state', state);
      if (!saved || Date.now() - Date.parse(saved.created_date) > STATE_TTL_MS) return null;
      return saved;
    };

    // One row per Google account: connecting another account adds one,
    // connecting the same account again refreshes it. autoShare null keeps the
    // person's setting (sharing off for their first account: trips are private until shared); a choice made
    // here applies to all their accounts.
    // deno-lint-ignore no-explicit-any
    const saveConnection = async (user: any, tokens: any, autoShare: boolean | null) => {
      const { data: mine } = await db.from('calendar_connections').select('*').eq('user_id', user.id).order('created_date');
      const existing = (mine || []).find((c) => c.google_email === tokens.google_email);
      const share = autoShare ?? existing?.auto_share ?? mine?.[0]?.auto_share ?? false;
      const row = {
        user_id: user.id,
        user_email: user.email,
        google_email: tokens.google_email,
        refresh_token: tokens.refresh_token || existing?.refresh_token || null,
        access_token: tokens.access_token,
        access_token_expires_at: tokens.access_token_expires_at,
        auto_share: share,
        status: 'active',
        last_error: null,
      };
      const { data: conn, error } = await db.from('calendar_connections')
        .upsert(row, { onConflict: 'user_id,google_email' }).select('*').single();
      if (error) throw new Error(error.message);
      if (conn.event_prefix == null) await db.from('calendar_connections').update({ event_prefix: `${conn.id}/` }).eq('id', conn.id);
      if ((mine || []).some((c) => c.auto_share !== share)) {
        await db.from('calendar_connections').update({ auto_share: share }).eq('user_id', user.id);
      }
      let summary = null;
      let syncError = null;
      try {
        summary = await syncUser(db, user.id);
      } catch (err) {
        syncError = (err as Error).message;
      }
      return { conn, summary, syncError };
    };

    // ---- Sign up / sign in with Google -----------------------------------
    if (body.action === 'signin_start') {
      const state = await newState(null, `${SIGN_IN_MARK}.a`);
      // Without the calendar it's a plain sign-in: no refresh token is asked
      // for, and Google only asks for consent the first time.
      const withCalendar = body.calendar === true;
      return Response.json({
        auth_url: authorizationUrl(state, withCalendar ? CALENDAR_SIGN_IN_SCOPES : SIGN_IN_SCOPES, !withCalendar),
      });
    }

    if (body.action === 'signin_finish') {
      const { code, state } = body;
      if (!code || !state || !String(state).includes(`${SIGN_IN_MARK}.`)) {
        return Response.json({ error: 'Google didn\'t send the sign-in back. Please try again.' }, { status: 400 });
      }
      const saved = await takeState(state);
      if (!saved || saved.user_id) {
        return Response.json({ error: 'This sign-in link has expired. Please try again.' }, { status: 400 });
      }

      const tokens = await exchangeCode(code);
      if (!tokens.google_email || !tokens.email_verified) {
        await revokeToken(tokens.refresh_token || tokens.access_token);
        return Response.json({ error: 'Google didn\'t share a verified email address for this account.' }, { status: 400 });
      }
      const email = tokens.google_email.toLowerCase();

      // Create the account if there isn't one. Google has verified the email
      // address, so it's confirmed straight away.
      let isNew = false;
      const { error: createError } = await db.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: tokens.name || undefined, avatar_url: tokens.picture || undefined },
      });
      if (!createError) isNew = true;
      else if (!/already|registered|exists/i.test(createError.message)) throw new Error(createError.message);

      // A one-time sign-in token for the browser (nothing is emailed).
      const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email });
      if (linkError || !link?.user || !link?.properties?.hashed_token) {
        throw new Error(linkError?.message || 'Could not sign you in.');
      }
      // An earlier email sign-up that was never confirmed: Google just
      // confirmed the address, which also creates the Waldo profile. Whoever
      // signed up may not own the address, so their password stops working;
      // the owner can set one with "Forgot password".
      if (!link.user.email_confirmed_at) {
        const { error } = await db.auth.admin.updateUserById(link.user.id, {
          email_confirm: true,
          password: `${crypto.randomUUID()}Aa1!`,
        });
        if (error) throw new Error(error.message);
      }

      const { data: user } = await db.from('users').select('*').eq('auth_id', link.user.id).maybeSingle();
      if (!user) throw new Error('Your Waldo account could not be set up. Please try again.');
      if (user.deleted || user.disabled) {
        await revokeToken(tokens.refresh_token || tokens.access_token);
        return Response.json({ error: 'This Waldo account is closed.' }, { status: 403 });
      }

      // No calendar access in this grant: sign in only. The tokens aren't
      // kept, and an existing calendar connection is left untouched.
      if (!tokens.has_calendar) {
        return Response.json({
          success: true,
          is_new: isNew,
          token_hash: link.properties.hashed_token,
          calendar_connected: false,
        });
      }

      const { summary, syncError } = await saveConnection(user, tokens, null);
      return Response.json({
        success: true,
        is_new: isNew,
        token_hash: link.properties.hashed_token,
        calendar_connected: true,
        summary,
        sync_error: syncError,
      });
    }

    // ---- Connect a calendar to the signed-in account -----------------------
    const user = await createClientFromRequest(req).auth.me();
    if (!user) return Response.json({ error: 'Please sign in to Waldo first.' }, { status: 401 });

    if (body.action === 'start') {
      // The sharing choice rides along in the state so 'finish' can apply it.
      const state = await newState(user.id, `.${body.auto_share === false ? 'r' : 'a'}`);
      // login_hint: reconnecting one account preselects it in Google's chooser.
      const hint = typeof body.login_hint === 'string' && body.login_hint.includes('@') ? body.login_hint : undefined;
      return Response.json({ auth_url: authorizationUrl(state, undefined, false, hint) });
    }

    if (body.action === 'finish') {
      const { code, state } = body;
      if (!code || !state) return Response.json({ error: 'Google didn\'t send the connection back. Please try again.' }, { status: 400 });
      const saved = await takeState(state);
      if (!saved || saved.user_id !== user.id) {
        return Response.json({ error: 'This link has expired. Please connect your calendar again.' }, { status: 400 });
      }

      const tokens = await exchangeCode(code);
      if (!tokens.has_calendar) {
        await revokeToken(tokens.refresh_token || tokens.access_token);
        return Response.json({ error: NEEDS_CALENDAR }, { status: 400 });
      }

      const { conn, summary, syncError } = await saveConnection(user, tokens, !String(state).endsWith('.r'));
      return Response.json({ success: true, google_email: conn.google_email, summary, sync_error: syncError });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[googleCalendarConnect]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
