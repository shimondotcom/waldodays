import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { code } = await req.json();
        
        if (!code) {
             return Response.json({ error: 'Code is required' }, { status: 400 });
        }

        // 1. Find a connection with this code and this user's email
        // We need to find *who invited me*.
        // Search connections where `connected_user_email` matches `user.email` AND `invite_code` matches `code`.
        // Using Service Role because I (the new user) don't own these connection records (the inviter does).
        const connections = await base44.asServiceRole.entities.Connection.filter({
            connected_user_email: user.email,
            invite_code: code
        });

        if (!connections || connections.length === 0) {
            // Also check mobile phone?
            // For now just email.
            return Response.json({ error: 'Invalid code or no invitation found for your email.' }, { status: 400 });
        }

        // 2. Mark user as verified
        await base44.auth.updateMe({ invite_verified: true });

        // 3. Update the connection records (link the new user ID)
        // There might be multiple people who invited me?
        // Update all matching connections to have my `connected_user_id`?
        // Ideally yes.
        for (const conn of connections) {
             await base44.asServiceRole.entities.Connection.update(conn.id, {
                 connected_user_id: user.id,
                 // invite_code: null // Optional: clear code to prevent reuse? Or keep record.
             });
        }

        return Response.json({ success: true });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});