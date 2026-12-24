// Finishes connecting X after the person approves Waldo there, then sets
// their X location once.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { canUse } from '../_shared/plans.js';
import { exchangeCode, PLUS_NEEDED, syncUserTwitterLocation } from '../_shared/twitter.ts';

const STATE_TTL_MS = 30 * 60 * 1000;

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Please sign in to Waldo, then connect X again.' }, { status: 401 });
    if (!canUse(user, 'x_sync')) return Response.json({ error: PLUS_NEEDED }, { status: 402 });

    const { code, state } = await req.json();
    if (!code || !state) {
      return Response.json({ error: "X didn't send the connection back. Please try again." }, { status: 400 });
    }

    // The person finishing must be the one who started: otherwise a link made
    // by someone else could put this person's city on that someone's X account.
    const db = getServiceClient();
    const { data: saved } = await db.from('status_oauth_states').select('*').eq('state', state).maybeSingle();
    await db.from('status_oauth_states').delete().eq('state', state);
    if (!saved || saved.provider !== 'x' || saved.user_id !== user.id || Date.now() - Date.parse(saved.created_date) > STATE_TTL_MS) {
      return Response.json({ error: 'This connection link has expired. Please try again.' }, { status: 400 });
    }

    const entities = base44.asServiceRole.entities;
    const account = {
      ...(await exchangeCode(code, saved.code_verifier)),
      auto_sync: true,
      // New tokens: set the location again even if it hasn't changed.
      last_synced_location: null,
      last_synced_at: null,
      last_sync_error: null,
    };
    const [existing] = await entities.TwitterConnection.filter({ user_id: user.id });
    if (existing) await entities.TwitterConnection.update(existing.id, account);
    else await entities.TwitterConnection.create({ user_id: user.id, user_email: user.email, ...account });

    let synced = null;
    let syncError = null;
    try {
      synced = await syncUserTwitterLocation(entities, user);
    } catch (error) {
      syncError = error.message;
    }
    return Response.json({ success: true, twitter_username: account.twitter_username, synced, sync_error: syncError });
  } catch (error) {
    console.error(`[twitterOAuthCallback] ${error.message}`);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
