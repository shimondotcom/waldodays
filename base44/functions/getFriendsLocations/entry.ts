import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date().toISOString().split('T')[0];

        // Get all FriendLocation records requested by this user that are shared and not expired
        const allRecords = await base44.asServiceRole.entities.FriendLocation.filter({
            requester_id: user.id,
            status: 'shared'
        });

        // Filter out expired ones
        const activeLocations = allRecords.filter(r => r.expires_at >= today);

        // Mark expired ones
        const expiredRecords = allRecords.filter(r => r.expires_at < today);
        for (const expired of expiredRecords) {
            await base44.asServiceRole.entities.FriendLocation.update(expired.id, { status: 'expired' });
        }

        return Response.json({ locations: activeLocations });

    } catch (error) {
        console.error('getFriendsLocations error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});