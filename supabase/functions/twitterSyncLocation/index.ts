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

    const body = await req.json();
    const { location_text } = body;

    if (!location_text) {
      return Response.json({ error: 'location_text is required' }, { status: 400 });
    }

    // Get the user's Twitter connection
    const connections = await base44.entities.TwitterConnection.filter({ user_id: user.id });
    if (connections.length === 0) {
      return Response.json({ error: 'No Twitter connection found' }, { status: 404 });
    }

    const connection = connections[0];
    const apiKey = Deno.env.get('TWITTER_API_KEY');
    const apiSecret = Deno.env.get('TWITTER_API_SECRET_KEY');

    const oauth = new OAuth({
      consumer: { key: apiKey, secret: apiSecret },
      signature_method: 'HMAC-SHA1',
      hash_function(base_string, key) {
        return createHmac('sha1', key).update(base_string).digest('base64');
      },
    });

    const updateUrl = 'https://api.twitter.com/1.1/account/update_profile.json';
    const requestData = {
      url: updateUrl,
      method: 'POST',
      data: { location: location_text },
    };

    const token = { key: connection.access_token, secret: connection.access_token_secret };
    const headers = oauth.toHeader(oauth.authorize(requestData, token));

    const formBody = `location=${encodeURIComponent(location_text)}`;
    const response = await fetch(updateUrl, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody,
    });

    const data = await response.json();
    if (!response.ok) {
      return Response.json({ error: 'Twitter API error', details: data }, { status: 500 });
    }

    return Response.json({ success: true, location: data.location });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
