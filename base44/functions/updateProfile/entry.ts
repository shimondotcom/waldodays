import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const data = await req.json();
        
        const updateData = {};
        if (data.display_name !== undefined) updateData.display_name = data.display_name;
        if (data.default_visibility !== undefined) updateData.default_visibility = data.default_visibility;
        if (data.avatar !== undefined) updateData.avatar = data.avatar;
        if (data.onboarding_complete !== undefined) updateData.onboarding_complete = data.onboarding_complete;

        // Handle username update with uniqueness check
        if (data.username !== undefined) {
            const raw = data.username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
            if (raw.length < 3) {
                return Response.json({ error: 'Username must be at least 3 characters' }, { status: 400 });
            }
            const existing = await base44.asServiceRole.entities.User.filter({ username: raw });
            const takenByOther = existing.filter(u => u.id !== user.id);
            if (takenByOther.length > 0) {
                return Response.json({ error: 'Username is already taken' }, { status: 409 });
            }
            updateData.username = raw;
        }

        await base44.asServiceRole.entities.User.update(user.id, updateData);

        // Propagate display_name / avatar to Connections
        if (data.display_name || data.avatar) {
            const connections = await base44.asServiceRole.entities.Connection.filter({ 
                connected_user_email: user.email 
            });
            
            const updates = [];
            for (const conn of connections) {
                const connUpdate = {};
                if (data.display_name) connUpdate.connected_user_name = data.display_name;
                if (data.avatar) connUpdate.connected_user_avatar = data.avatar;
                updates.push(base44.asServiceRole.entities.Connection.update(conn.id, connUpdate));
            }
            await Promise.all(updates);
        }

        return Response.json({ success: true, username: updateData.username });

    } catch (error) {
        console.error('updateProfile error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});