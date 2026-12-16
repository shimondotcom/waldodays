import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';

// Someone who gets a Waldo user's emails stops getting them, from the link in
// those emails (/Unsubscribe?token=...). No sign-in: the token is the proof.
//   { token, preview: true }  who the link is for, without changing anything
//                             (the page shows "Stop getting updates from X?")
//   { token }                 opt out: the connection is deleted and the address
//                             is remembered in connection_opt_outs, so that person
//                             can't add them again (inviteUser checks it).
serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        // From the /Unsubscribe page: JSON { token, preview }. From a mail app's
        // one-click button (RFC 8058): POST ?token=... with a form body.
        const queryToken = new URL(req.url).searchParams.get('token');
        // Only a POST unsubscribes, so link scanners that GET the URL change nothing.
        if (queryToken && req.method !== 'POST') {
            return Response.json({ error: 'Use the unsubscribe link in the email.' }, { status: 405 });
        }
        let body: { token?: unknown; preview?: unknown } = {};
        if (!queryToken) body = await req.json();
        const token = queryToken || body.token;
        const preview = queryToken ? false : body.preview;

        if (!token || typeof token !== 'string') {
            return Response.json({ error: 'This link is missing its unsubscribe code. Try the link from the email again.' }, { status: 400 });
        }

        const connections = await base44.asServiceRole.entities.Connection.filter({ unsubscribe_token: token });
        const connection = connections?.[0];
        if (!connection) {
            // Already used, or the person removed them: either way no more emails.
            return Response.json({ success: true, alreadyDone: true });
        }

        let ownerName = '';
        try {
            const owners = await base44.asServiceRole.entities.User.filter({ id: connection.user_id });
            const owner = owners?.[0];
            ownerName = owner?.display_name || owner?.full_name || '';
        } catch (e) {
            console.error('Could not look up connection owner:', e);
        }

        if (preview) {
            return Response.json({ success: true, ownerName });
        }

        const email = String(connection.connected_user_email || '').trim().toLowerCase();
        if (email) {
            const { error } = await getServiceClient()
                .from('connection_opt_outs')
                .upsert({ user_id: connection.user_id, email }, { onConflict: 'user_id,email', ignoreDuplicates: true });
            if (error) console.error('Could not record opt-out:', error);
        }

        await base44.asServiceRole.entities.Connection.delete(connection.id);

        return Response.json({ success: true, ownerName });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
