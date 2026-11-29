import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { auto_sync } = body;

    const connections = await base44.entities.TwitterConnection.filter({ user_id: user.id });
    if (connections.length === 0) {
      return Response.json({ error: 'No connection found' }, { status: 404 });
    }

    await base44.entities.TwitterConnection.update(connections[0].id, { auto_sync });
    return Response.json({ success: true, auto_sync });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
