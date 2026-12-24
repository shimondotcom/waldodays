// Puts the user's current Waldo location on their X profile.
//   Signed-in user ("Sync now"):  {}                      -> always pushes now
//   Scheduler / database trigger:  { user_email }         -> that user, if auto-sync is on and it changed
//                                  { all: true }          -> every connected user with auto-sync on
import { createClientFromRequest, isInternal, serve } from '../_shared/compat.ts';
import { PLUS_NEEDED, syncUserTwitterLocation } from '../_shared/twitter.ts';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const service = base44.asServiceRole.entities;
    const body = await req.json().catch(() => ({}));

    if (await isInternal(req)) {
      let users = [];
      if (body.all) {
        const connections = await service.TwitterConnection.filter({ auto_sync: true });
        const ids = [...new Set(connections.map((c) => c.user_id))];
        users = ids.length ? await service.User.filter({ id: { $in: ids } }) : [];
      } else if (body.user_email) {
        users = await service.User.filter({ email: body.user_email });
      }
      const results = [];
      for (const user of users) {
        try {
          results.push({ user_id: user.id, ...(await syncUserTwitterLocation(service, user)) });
        } catch (error) {
          console.error(`[twitterSyncLocation] ${user.id}: ${error.message}`);
          results.push({ user_id: user.id, status: 'error', error: error.message });
        }
      }
      return Response.json({ results });
    }

    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const result = await syncUserTwitterLocation(service, user, { force: true });
    switch (result.status) {
      case 'not_connected':
        return Response.json({ error: 'Your X account is not connected.' }, { status: 404 });
      case 'plus_needed':
        return Response.json({ error: PLUS_NEEDED }, { status: 402 });
      case 'no_location':
        return Response.json({ error: 'Add a trip first: Waldo shows the city you\'re in today, or the last one you were in.' }, { status: 400 });
      default:
        return Response.json({ success: true, location: result.location });
    }
  } catch (error) {
    console.error(`[twitterSyncLocation] ${error.message}`);
    return Response.json({ error: error.message }, { status: 502 });
  }
});
