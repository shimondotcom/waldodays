// Keeps Slack statuses and Roam status bubbles in step with where people are.
// Only the database and the scheduler call it (see the migration
// 20261220000002_work_chat_status.sql):
//   { user_email }  -> that person, after one of their trips changed
//   { all: true }   -> everyone connected, every hour, so a trip that starts or
//                      ends today shows up, and Roam bubbles (24 hours at most)
//                      are set again before they expire.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { syncUser } from '../_shared/workStatus.ts';

serve(async (req) => {
  try {
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    let userIds: string[] = [];
    if (body.all) {
      const { data } = await db.from('status_connections').select('user_id').eq('auto_sync', true).neq('status', 'revoked');
      userIds = [...new Set((data || []).map((r) => r.user_id))];
    } else if (body.user_email) {
      const { data } = await db.from('users').select('id').eq('email', body.user_email);
      userIds = (data || []).map((r) => r.id);
    }
    if (!userIds.length) return Response.json({ results: [] });

    const { data: users } = await db.from('users').select('*').in('id', userIds);
    const results = [];
    for (const user of users || []) {
      if (user.deleted || user.disabled) continue;
      results.push({ user_id: user.id, connections: await syncUser(db, user) });
    }
    return Response.json({ results });
  } catch (error) {
    console.error(`[syncWorkStatus] ${(error as Error).message}`);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}, { internal: true });
