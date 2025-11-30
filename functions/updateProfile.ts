import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const data = await req.json();
        
        // 1. Update User Entity
        const updateData = {};
        if (data.display_name !== undefined) updateData.display_name = data.display_name;
        if (data.default_visibility !== undefined) updateData.default_visibility = data.default_visibility;
        if (data.avatar !== undefined) updateData.avatar = data.avatar;
        if (data.onboarding_complete !== undefined) updateData.onboarding_complete = data.onboarding_complete;

        await base44.asServiceRole.entities.User.update(user.id, updateData);

        // 2. Propagate to Connections
        // If name or avatar changed, update all connections where this user is the "connected_user"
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

        return Response.json({ success: true });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});