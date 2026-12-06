import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { syncUserTwitterLocation, twitterOAuth } from '../_shared/twitter.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // The X account is linked to whoever is signed in, never to an ID taken from
    // the callback URL (which anyone could edit).
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Please sign in to Waldo, then connect X again.' }, { status: 401 });
    }
    const waldo_user_id = user.id;
    const waldo_user_email = user.email;

    const body = await req.json();
    const { oauth_token, oauth_verifier } = body;

    if (!oauth_token || !oauth_verifier) {
      return Response.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const oauth = twitterOAuth();

    const accessTokenUrl = 'https://api.twitter.com/oauth/access_token';
    const requestData = { url: accessTokenUrl, method: 'POST' };
    const headers = oauth.toHeader(oauth.authorize(requestData, { key: oauth_token, secret: '' }));

    const response = await fetch(accessTokenUrl, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `oauth_verifier=${encodeURIComponent(oauth_verifier)}`,
    });

    const text = await response.text();
    if (!response.ok) {
      console.error(`[twitterOAuthCallback] access_token failed (${response.status}): ${text}`);
      return Response.json({ error: 'X did not complete the connection. Please try again.', details: text }, { status: 502 });
    }

    const params = new URLSearchParams(text);
    const accessToken = params.get('oauth_token');
    const accessTokenSecret = params.get('oauth_token_secret');
    const twitterUserId = params.get('user_id');
    const twitterUsername = params.get('screen_name');

    // Check if a connection already exists for this user
    const existing = await base44.asServiceRole.entities.TwitterConnection.filter({ user_id: waldo_user_id });

    if (existing.length > 0) {
      await base44.asServiceRole.entities.TwitterConnection.update(existing[0].id, {
        access_token: accessToken,
        access_token_secret: accessTokenSecret,
        twitter_user_id: twitterUserId,
        twitter_username: twitterUsername,
        // New tokens: push the location again even if it hasn't changed.
        last_synced_location: null,
        last_sync_error: null,
      });
    } else {
      await base44.asServiceRole.entities.TwitterConnection.create({
        user_id: waldo_user_id,
        user_email: waldo_user_email,
        twitter_user_id: twitterUserId,
        twitter_username: twitterUsername,
        access_token: accessToken,
        access_token_secret: accessTokenSecret,
        auto_sync: true,
      });
    }

    // Put the current location on X straight away (auto-sync is on by default).
    let synced = null;
    try {
      synced = await syncUserTwitterLocation(base44.asServiceRole.entities, user);
    } catch (error) {
      console.error(`[twitterOAuthCallback] first sync failed: ${error.message}`);
    }

    return Response.json({ success: true, twitter_username: twitterUsername, synced });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
