import { createClientFromRequest, serve } from '../_shared/compat.ts';
import OAuth from 'npm:oauth-1.0a@2.2.6';
import { createHmac } from 'node:crypto';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = Deno.env.get('TWITTER_API_KEY');
    const apiSecret = Deno.env.get('TWITTER_API_SECRET_KEY');
    const callbackUrl = Deno.env.get('TWITTER_CALLBACK_URL');

    const oauth = new OAuth({
      consumer: { key: apiKey, secret: apiSecret },
      signature_method: 'HMAC-SHA1',
      hash_function(base_string, key) {
        return createHmac('sha1', key).update(base_string).digest('base64');
      },
    });

    const requestTokenUrl = 'https://api.twitter.com/oauth/request_token';
    const requestData = { url: requestTokenUrl, method: 'POST' };
    const headers = oauth.toHeader(oauth.authorize(requestData));

    const response = await fetch(requestTokenUrl, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `oauth_callback=${encodeURIComponent(callbackUrl + '?waldo_user_id=' + user.id + '&waldo_user_email=' + encodeURIComponent(user.email))}`,
    });

    const text = await response.text();
    if (!response.ok) {
      return Response.json({ error: 'Failed to get request token', details: text }, { status: 500 });
    }

    const params = new URLSearchParams(text);
    const oauthToken = params.get('oauth_token');

    const authUrl = `https://api.twitter.com/oauth/authorize?oauth_token=${oauthToken}`;
    return Response.json({ auth_url: authUrl });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
