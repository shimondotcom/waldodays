import { createClientFromRequest, serve } from '../_shared/compat.ts';
import OAuth from 'npm:oauth-1.0a@2.2.6';
import { createHmac } from 'node:crypto';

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

    const apiKey = Deno.env.get('TWITTER_API_KEY');
    const apiSecret = Deno.env.get('TWITTER_API_SECRET_KEY');

    const oauth = new OAuth({
      consumer: { key: apiKey, secret: apiSecret },
      signature_method: 'HMAC-SHA1',
      hash_function(base_string, key) {
        return createHmac('sha1', key).update(base_string).digest('base64');
      },
    });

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
      return Response.json({ error: 'Failed to get access token', details: text }, { status: 500 });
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

    return Response.json({ success: true, twitter_username: twitterUsername });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
