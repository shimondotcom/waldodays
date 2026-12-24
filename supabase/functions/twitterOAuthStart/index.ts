// "Connect X" on the Share page: makes the link to approve Waldo on X. X sends the
// person back to /twitter/callback (src/pages/TwitterCallback.jsx).
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { canUse } from '../_shared/plans.js';
import { authorizationUrl, isConfigured, PLUS_NEEDED, randomToken } from '../_shared/twitter.ts';

const STATE_TTL_MS = 30 * 60 * 1000;

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!canUse(user, 'x_sync')) return Response.json({ error: PLUS_NEEDED }, { status: 402 });
    if (!isConfigured()) return Response.json({ error: "X isn't set up on this server yet." }, { status: 503 });

    // Remember who asked, so only they can finish this connection.
    const state = randomToken();
    const codeVerifier = randomToken();
    const db = getServiceClient();
    await db.from('status_oauth_states').delete().lt('created_date', new Date(Date.now() - STATE_TTL_MS).toISOString());
    const { error } = await db.from('status_oauth_states')
      .insert({ state, user_id: user.id, provider: 'x', code_verifier: codeVerifier });
    if (error) throw new Error(error.message);

    return Response.json({ auth_url: await authorizationUrl(state, codeVerifier) });
  } catch (error) {
    console.error(`[twitterOAuthStart] ${error.message}`);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
