import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { revoke } from '../_shared/twitter.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const connections = await base44.asServiceRole.entities.TwitterConnection.filter({ user_id: user.id });
    if (connections.length === 0) {
      return Response.json({ success: true });
    }

    await revoke(connections[0]);
    await base44.asServiceRole.entities.TwitterConnection.delete(connections[0].id);
    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
