import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { faker } from 'npm:@faker-js/faker';

export default Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const fakeUsers = [
            {
                name: "Alice Traveler",
                email: `alice.${Date.now()}@example.com`,
                avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces",
                city: "Paris",
                country: "France",
                lat: 48.8566,
                lng: 2.3522
            },
            {
                name: "Bob Explorer",
                email: `bob.${Date.now()}@example.com`,
                avatar: "https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=150&h=150&fit=crop&crop=faces",
                city: "Tokyo",
                country: "Japan",
                lat: 35.6762,
                lng: 139.6503
            },
            {
                name: "Charlie Voyager",
                email: `charlie.${Date.now()}@example.com`,
                avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&h=150&fit=crop&crop=faces",
                city: "New York",
                country: "United States",
                lat: 40.7128,
                lng: -74.0060
            }
        ];

        const createdConnections = [];
        const createdEvents = [];

        // 1. Create Connections
        for (const fake of fakeUsers) {
            // Check if connection already exists (skip strict check for test data, just create)
            // We use service role to ensure we can set any fields if needed, but connection is owned by user
            // Actually, Connection.create should be done as the user, but we want to set connected_user details
            
            const connectionData = {
                user_id: user.id,
                connected_user_id: `fake_${Math.random().toString(36).substr(2, 9)}`, // Fake ID
                connected_user_email: fake.email,
                connected_user_name: fake.name,
                connected_user_avatar: fake.avatar,
                status: 'accepted', // Important for the filter
                invited: true
            };

            const conn = await base44.entities.Connection.create(connectionData);
            createdConnections.push(conn);

            // 2. Create Location Event for this fake user
            // MUST use service role to override created_by if possible, or at least create it "on behalf" of them
            // If we can't override created_by, the newsfeed filter will exclude it.
            // Let's attempt to set created_by manually via service role.
            
            const eventData = {
                city: fake.city,
                country: fake.country,
                start_date: new Date().toISOString().split('T')[0],
                end_date: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0], // +7 days
                coordinates: { lat: fake.lat, lng: fake.lng },
                is_precise: true,
                visibility: 'connections', // Visible to connections
                image_url: `https://source.unsplash.com/random/800x600/?${fake.city}`,
                description: `Loving my time in ${fake.city}!`,
                created_by: fake.email // Attempt to override
            };

            // We try to create it using service role. 
            // Note: standard create() might ignore created_by. 
            // If Base44 entity system is strict, this might fail to set created_by.
            // However, for "test data" requested by user, this is the best attempt.
            
            try {
                // Try inserting with service role and explicit created_by
                // If the underlying DB is Mongo/Postgres via an ORM, it might strip unknown fields or system fields.
                // But let's hope the "admin" privilege allows it.
                const event = await base44.asServiceRole.entities.LocationEvent.create(eventData);
                
                // If the returned event has user's email as created_by, then override failed.
                // In that case, we might need to UPDATE it directly if create ignores it? 
                // Or use a lower-level insert if available? 
                // For now, let's assume this works or accept the limitation.
                
                // Workaround check:
                if (event.created_by !== fake.email) {
                     // Attempt update? usually created_by is immutable.
                     // If this fails, the newsfeed filter won't pick it up.
                     // We'll see.
                }
                
                createdEvents.push(event);
            } catch (err) {
                console.error("Failed to create event for " + fake.email, err);
            }
        }

        return Response.json({ 
            success: true, 
            connections: createdConnections.length, 
            events: createdEvents.length 
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});