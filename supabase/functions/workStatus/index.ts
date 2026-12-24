// Work chat status and GitHub location, from the browser (the cards on Share).
// Slack, Roam and GitHub send people back to /status/callback
// (src/pages/WorkStatusCallback.jsx) after each 'start'.
//
//   { action: 'status' }                       -> { providers: { slack, roam, github }, connections: [...] }
//   { action: 'start', provider }              -> { auth_url }
//   { action: 'finish', code, state }          -> saves the connection, sets the status once
//   { action: 'sync', providers? }             -> sets those apps' connections now (replaces a typed status)
//   { action: 'settings', id, auto_sync }      -> turns updates on or off for one connection
//   { action: 'disconnect', id }               -> clears Waldo's status and forgets the tokens
//
// Everything runs as whoever is signed in; a connection is never linked to
// something taken from the URL. Tokens never go to the browser.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import {
  authorizationUrl, clearStatus, exchangeCode, isConfigured, label, placeForEvents,
  PROVIDERS, type Provider, revoke, syncConnection, syncUser,
} from '../_shared/workStatus.ts';

const STATE_TTL_MS = 30 * 60 * 1000;

// deno-lint-ignore no-explicit-any
const publicView = (c: any) => ({
  id: c.id,
  provider: c.provider,
  account_name: c.account_name,
  auto_sync: c.auto_sync,
  status: c.status,
  last_synced_status: c.last_synced_status,
  last_synced_at: c.last_synced_at,
  last_sync_error: c.last_sync_error,
});

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Please sign in to Waldo first.' }, { status: 401 });
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    const mine = async () => {
      const { data } = await db.from('status_connections').select('*').eq('user_id', user.id).order('created_date');
      return data || [];
    };
    const one = async (id: string) => (await mine()).find((c) => c.id === id) || null;

    if (body.action === 'status') {
      return Response.json({
        providers: Object.fromEntries(PROVIDERS.map((p) => [p, isConfigured(p)])),
        connections: (await mine()).map(publicView),
      });
    }

    if (body.action === 'start') {
      const provider = body.provider as Provider;
      if (!PROVIDERS.includes(provider)) return Response.json({ error: 'Unknown app.' }, { status: 400 });
      if (!isConfigured(provider)) {
        return Response.json({ error: `${label(provider)} isn't set up on this server yet.` }, { status: 503 });
      }
      await db.from('status_oauth_states').delete().lt('created_date', new Date(Date.now() - STATE_TTL_MS).toISOString());
      const random = (length: number) =>
        Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => b.toString(16).padStart(2, '0')).join('');
      const state = `${random(24)}.${provider}`;
      const codeVerifier = random(32);
      const { error } = await db.from('status_oauth_states').insert({ state, user_id: user.id, provider, code_verifier: codeVerifier });
      if (error) throw new Error(error.message);
      return Response.json({ auth_url: await authorizationUrl(provider, state, codeVerifier) });
    }

    if (body.action === 'finish') {
      const { code, state } = body;
      if (!code || !state) return Response.json({ error: 'The app didn\'t send the connection back. Please try again.' }, { status: 400 });
      const { data: saved } = await db.from('status_oauth_states').select('*').eq('state', state).maybeSingle();
      await db.from('status_oauth_states').delete().eq('state', state);
      if (!saved || saved.user_id !== user.id || Date.now() - Date.parse(saved.created_date) > STATE_TTL_MS) {
        return Response.json({ error: 'This connection link has expired. Please try again.' }, { status: 400 });
      }
      const provider = saved.provider as Provider;
      const account = await exchangeCode(provider, code, saved.code_verifier);
      if (!account.external_user_id) throw new Error(`${label(provider)} didn't say which account this is.`);

      const { data: conn, error } = await db.from('status_connections').upsert({
        user_id: user.id,
        user_email: user.email,
        provider,
        account_id: account.account_id,
        account_name: account.account_name,
        external_user_id: account.external_user_id,
        access_token: account.access_token,
        refresh_token: account.refresh_token,
        token_expires_at: account.token_expires_at,
        status: 'active',
        last_sync_error: null,
        // New tokens: set the status again even if it hasn't changed.
        last_synced_status: null,
      }, { onConflict: 'user_id,provider,account_id' }).select('*').single();
      if (error) throw new Error(error.message);
      // One GitHub profile per person: connecting another account replaces it.
      if (provider === 'github') {
        await db.from('status_connections').delete().eq('user_id', user.id).eq('provider', 'github').neq('id', conn.id);
      }

      const { data: events } = await db.from('location_events').select('*').eq('created_by_id', user.id);
      let synced = null;
      let syncError = null;
      try {
        // Not forced: a status the person typed in Slack themselves stays.
        synced = await syncConnection(db, conn, placeForEvents(events || []));
      } catch (err) {
        syncError = (err as Error).message;
      }
      return Response.json({ success: true, provider, account_name: conn.account_name, synced, sync_error: syncError });
    }

    if (body.action === 'sync') {
      const providers = Array.isArray(body.providers) ? PROVIDERS.filter((p) => body.providers.includes(p)) : PROVIDERS;
      const results = await syncUser(db, user, { force: true, providers });
      return Response.json({ results, connections: (await mine()).map(publicView) });
    }

    if (body.action === 'settings') {
      const conn = await one(body.id);
      if (!conn) return Response.json({ error: 'Connection not found.' }, { status: 404 });
      const autoSync = !!body.auto_sync;
      await db.from('status_connections').update({ auto_sync: autoSync }).eq('id', conn.id);
      if (!autoSync) await clearStatus(db, conn);
      else {
        const { data: events } = await db.from('location_events').select('*').eq('created_by_id', user.id);
        try {
          await syncConnection(db, { ...conn, auto_sync: true }, placeForEvents(events || []), { force: true });
        } catch (err) {
          return Response.json({ success: true, sync_error: (err as Error).message });
        }
      }
      return Response.json({ success: true });
    }

    if (body.action === 'disconnect') {
      const conn = await one(body.id);
      if (!conn) return Response.json({ success: true });
      await clearStatus(db, conn);
      await revoke(db, conn);
      await db.from('status_connections').delete().eq('id', conn.id);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    console.error(`[workStatus] ${(error as Error).message}`);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
