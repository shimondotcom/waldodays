import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { displayPrefix, generateKey, hashKey } from '../_shared/agentKeys.ts';

// Lets a signed-in user manage the keys their AI assistants use to reach the
// Waldo MCP server. Actions: list, create { name }, revoke { id }.
// The full key is returned only once, by create.

const MAX_ACTIVE_KEYS = 10;
const PUBLIC_COLUMNS = 'id, name, key_prefix, created_date, last_used_date';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

        const db = getServiceClient();
        const body = await req.json().catch(() => ({}));
        const action = body.action || 'list';

        if (action === 'list') {
            const { data, error } = await db.from('agent_keys').select(PUBLIC_COLUMNS)
                .eq('user_id', user.id).is('revoked_date', null).order('created_date', { ascending: false });
            if (error) throw new Error(error.message);
            return Response.json({ keys: data });
        }

        if (action === 'create') {
            const name = String(body.name || '').trim().slice(0, 60) || 'AI assistant';
            const { count } = await db.from('agent_keys').select('id', { count: 'exact', head: true })
                .eq('user_id', user.id).is('revoked_date', null);
            if ((count ?? 0) >= MAX_ACTIVE_KEYS) {
                return Response.json({ error: `You can have up to ${MAX_ACTIVE_KEYS} connected assistants. Disconnect one first.` }, { status: 400 });
            }
            const key = generateKey();
            const { data, error } = await db.from('agent_keys').insert({
                user_id: user.id,
                name,
                key_hash: await hashKey(key),
                key_prefix: displayPrefix(key),
            }).select(PUBLIC_COLUMNS).single();
            if (error) throw new Error(error.message);
            return Response.json({ key: data, secret: key });
        }

        if (action === 'revoke') {
            if (!body.id) return Response.json({ error: 'id is required' }, { status: 400 });
            const { error } = await db.from('agent_keys').update({ revoked_date: new Date().toISOString() })
                .eq('id', body.id).eq('user_id', user.id).is('revoked_date', null);
            if (error) throw new Error(error.message);
            return Response.json({ success: true });
        }

        return Response.json({ error: 'Unknown action' }, { status: 400 });
    } catch (error) {
        console.error('agentKeys error:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
