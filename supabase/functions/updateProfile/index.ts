import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { revokeToken } from '../_shared/googleCalendar.ts';
import { clearStatus, revoke as revokeWorkStatus } from '../_shared/workStatus.ts';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const data = await req.json();

        // Handle account deletion
        if (data.delete_account === true) {
            // Delete all user's location events
            const events = await base44.asServiceRole.entities.LocationEvent.filter({ created_by_id: user.id });
            await Promise.all(events.map(e => base44.asServiceRole.entities.LocationEvent.delete(e.id)));

            // Delete all connections (both directions)
            const outgoing = await base44.asServiceRole.entities.Connection.filter({ user_id: user.id });
            const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: user.id });
            await Promise.all([...outgoing, ...incoming].map(c => base44.asServiceRole.entities.Connection.delete(c.id)));

            // Delete contacts saved from Google Contacts
            const { error: contactsError } = await getServiceClient().from('saved_contacts').delete().eq('user_id', user.id);
            if (contactsError) throw new Error(contactsError.message);

            // Revoke and delete every Google Calendar connection so syncing stops
            const db = getServiceClient();
            const { data: cals } = await db.from('calendar_connections').select('id, refresh_token, access_token').eq('user_id', user.id);
            for (const cal of cals || []) {
                await revokeToken(cal.refresh_token || cal.access_token);
                const { error: calError } = await db.from('calendar_connections').delete().eq('id', cal.id);
                if (calError) throw new Error(calError.message);
            }

            // Take Waldo's status off Slack / Roam and forget those tokens
            const { data: statusConns } = await db.from('status_connections').select('*').eq('user_id', user.id);
            for (const conn of statusConns || []) {
                await clearStatus(db, conn);
                await revokeWorkStatus(conn);
                const { error: statusError } = await db.from('status_connections').delete().eq('id', conn.id);
                if (statusError) throw new Error(statusError.message);
            }

            // Mark user as deleted
            await base44.asServiceRole.entities.User.update(user.id, { 
                display_name: 'Deleted User', 
                username: null, 
                avatar: null,
                deleted: true 
            });

            console.log(`Account deleted for user ${user.id} (${user.email})`);
            return Response.json({ success: true, deleted: true });
        }

        const updateData = {};
        if (data.display_name !== undefined) updateData.display_name = data.display_name;
        if (data.default_visibility !== undefined) updateData.default_visibility = data.default_visibility;
        if (data.avatar !== undefined) updateData.avatar = data.avatar;
        if (data.onboarding_complete !== undefined) updateData.onboarding_complete = data.onboarding_complete;
        if (data.home_city !== undefined) updateData.home_city = data.home_city;
        if (data.home_state !== undefined) updateData.home_state = data.home_state;
        if (data.home_country !== undefined) updateData.home_country = data.home_country;
        if (data.home_country_code !== undefined) updateData.home_country_code = data.home_country_code;
        if (data.home_lat !== undefined) updateData.home_lat = data.home_lat;
        if (data.home_lng !== undefined) updateData.home_lng = data.home_lng;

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
