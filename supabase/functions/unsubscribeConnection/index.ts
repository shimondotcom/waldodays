import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        // No auth required to unsubscribe, as we use a token
        // But we still need a client. 'createClientFromRequest' handles it?
        // If no user is logged in, base44.auth.me() returns null.
        // We need Service Role to delete the connection based on token?
        // Yes, because the user clicking the link is likely not logged in.

        const { token } = await req.json();

        if (!token) {
            return Response.json({ error: 'Token is required' }, { status: 400 });
        }

        // Find connection by unsubscribe_token
        // We need to use service role as the "unsubscriber" is anonymous
        const connections = await base44.asServiceRole.entities.Connection.filter({ unsubscribe_token: token });

        if (!connections || connections.length === 0) {
            return Response.json({ error: 'Invalid token or subscription not found.' }, { status: 404 });
        }

        const connection = connections[0];

        // Delete the connection
        await base44.asServiceRole.entities.Connection.delete(connection.id);

        return Response.json({ 
            success: true, 
            message: "You have been successfully unsubscribed.",
            userName: connection.connected_user_name || connection.connected_user_email
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
