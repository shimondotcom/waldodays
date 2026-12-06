import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { twitterOAuth } from '../_shared/twitter.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const callbackUrl = Deno.env.get('TWITTER_CALLBACK_URL');
    if (!callbackUrl) {
      console.error('[twitterOAuthStart] TWITTER_CALLBACK_URL is not set');
      return Response.json({ error: 'X is not set up on the server (TWITTER_CALLBACK_URL missing).' }, { status: 500 });
    }
    const oauth = twitterOAuth();

    const requestTokenUrl = 'https://api.twitter.com/oauth/request_token';
    const data = { oauth_callback: callbackUrl };
    const headers = oauth.toHeader(oauth.authorize({ url: requestTokenUrl, method: 'POST', data }));

    const response = await fetch(requestTokenUrl, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(data).toString(),
    });

    const text = await response.text();
    if (!response.ok) {
      console.error(`[twitterOAuthStart] request_token failed (${response.status}): ${text}`);
      return Response.json({ error: `X refused the connection request (${response.status}).`, details: text }, { status: 502 });
    }

    const params = new URLSearchParams(text);
    const oauthToken = params.get('oauth_token');
    if (!oauthToken || params.get('oauth_callback_confirmed') !== 'true') {
      console.error(`[twitterOAuthStart] unexpected request_token response: ${text}`);
      return Response.json({ error: 'X did not accept the callback URL.', details: text }, { status: 502 });
    }

    const authUrl = `https://api.twitter.com/oauth/authorize?oauth_token=${encodeURIComponent(oauthToken)}`;
    return Response.json({ auth_url: authUrl });
  } catch (error) {
    console.error(`[twitterOAuthStart] ${error.message}`);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
