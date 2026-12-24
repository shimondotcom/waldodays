import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { isConfigured } from '../_shared/twitter.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const connections = await base44.asServiceRole.entities.TwitterConnection.filter({ user_id: user.id });
    if (connections.length === 0) {
      return Response.json({ available: isConfigured(), connected: false });
    }

    const conn = connections[0];
    return Response.json({
      available: isConfigured(),
      connected: true,
      twitter_username: conn.twitter_username,
      auto_sync: conn.auto_sync,
      last_synced_location: conn.last_synced_location,
      last_synced_at: conn.last_synced_at,
      last_sync_error: conn.last_sync_error,
      id: conn.id,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
