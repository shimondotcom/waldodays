import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { canUse } from '../_shared/plans.js';
import { PLUS_NEEDED, syncUserTwitterLocation } from '../_shared/twitter.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { auto_sync } = body;

    if (auto_sync && !canUse(user, 'x_sync')) {
      return Response.json({ error: PLUS_NEEDED }, { status: 402 });
    }

    const connections = await base44.asServiceRole.entities.TwitterConnection.filter({ user_id: user.id });
    if (connections.length === 0) {
      return Response.json({ error: 'No connection found' }, { status: 404 });
    }

    await base44.asServiceRole.entities.TwitterConnection.update(connections[0].id, { auto_sync: !!auto_sync });

    // Turning it on brings X up to date right away.
    if (auto_sync) {
      try {
        const result = await syncUserTwitterLocation(base44.asServiceRole.entities, user, { force: true });
        return Response.json({ success: true, auto_sync: true, synced: result });
      } catch (error) {
        return Response.json({ success: true, auto_sync: true, sync_error: error.message });
      }
    }
    return Response.json({ success: true, auto_sync: false });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
