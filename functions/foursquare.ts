import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

export default Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { action, query, near, ll, fsq_id, code, redirect_uri } = await req.json();
        
        const clientId = Deno.env.get("FOURSQUARE_CLIENT_ID");
        const clientSecret = Deno.env.get("FOURSQUARE_CLIENT_SECRET");
        const apiKey = Deno.env.get("FOURSQUARE_API_KEY");

        // Auth Actions
        if (action === 'get_auth_url') {
            if (!clientId) return Response.json({ error: "Missing Client ID" }, { status: 500 });
            const authUrl = `https://foursquare.com/oauth2/authenticate?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(redirect_uri)}`;
            return Response.json({ url: authUrl });
        }

        if (action === 'exchange_token') {
            if (!clientId || !clientSecret) return Response.json({ error: "Missing Secrets" }, { status: 500 });
            
            const tokenUrl = `https://foursquare.com/oauth2/access_token?client_id=${clientId}&client_secret=${clientSecret}&grant_type=authorization_code&redirect_uri=${encodeURIComponent(redirect_uri)}&code=${code}`;
            
            const response = await fetch(tokenUrl);
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }

            // Save token to user
            await base44.auth.updateMe({ foursquare_access_token: data.access_token });
            
            return Response.json({ success: true });
        }

        if (action === 'sync_checkins') {
            if (!user.foursquare_access_token) {
                return Response.json({ error: "Not connected to Foursquare" }, { status: 400 });
            }

            // Fetch checkins (limit 250)
            const checkinsUrl = `https://api.foursquare.com/v2/users/self/checkins?oauth_token=${user.foursquare_access_token}&v=20231010&limit=250`;
            const response = await fetch(checkinsUrl);
            
            if (!response.ok) {
                 return Response.json({ error: "Failed to fetch checkins" }, { status: response.status });
            }
            
            const data = await response.json();
            const checkins = data.response.checkins.items;
            
            // Process and save unique venues
            // We'll map venues to our Place entity
            // We need to check if they already exist to avoid duplicates (simple check by fsq_id)
            // For simplicity, we'll just attempt to create and let's hope we can filter later or just upsert logic here
            
            // Filter existing places first to minimize DB calls
            const existingPlaces = await base44.entities.Place.filter({ created_by: user.email }, '-created_date', 1000);
            const existingIds = new Set(existingPlaces.map(p => p.fsq_id));
            
            const newPlaces = [];
            const processedIds = new Set(); // Handle duplicates in the fetch response itself

            for (const checkin of checkins) {
                const venue = checkin.venue;
                if (!venue) continue;
                
                if (existingIds.has(venue.id) || processedIds.has(venue.id)) continue;
                
                processedIds.add(venue.id);
                
                // Map FSQ Venue to Place
                const place = {
                    fsq_id: venue.id,
                    name: venue.name,
                    category: venue.categories?.[0]?.name || 'Check-in',
                    address: venue.location?.formattedAddress?.join(', ') || venue.location?.address,
                    city: venue.location?.city,
                    country: venue.location?.country,
                    lat: venue.location?.lat,
                    lng: venue.location?.lng,
                    rating: 0, // Checkins endpoint might not return rating, need venue details for that.
                    image_url: null, // Checkins might have photos but structure is complex.
                    website_url: venue.url,
                    list_name: "Swarm Import",
                    notes: checkin.shout || ""
                };
                newPlaces.push(place);
            }

            if (newPlaces.length > 0) {
                // Batch create (chunks of 50 just to be safe if API has limits, though bulkCreate handles it)
                await base44.entities.Place.bulkCreate(newPlaces);
            }

            return Response.json({ count: newPlaces.length });
        }

        // Existing Places Search
        if (action === 'search') {
             const headers = {
                'Authorization': apiKey,
                'accept': 'application/json'
            };
            
            // Build query params
            const params = new URLSearchParams();
            if (query) params.append('query', query);
            if (near) params.append('near', near);
            if (ll) params.append('ll', ll);
            params.append('limit', '20');
            // Include photos, rating, etc.
            params.append('fields', 'fsq_id,name,categories,location,photos,rating,website,description');

            const response = await fetch(`https://api.foursquare.com/v3/places/search?${params.toString()}`, {
                headers
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error("Foursquare API Error:", errorText);
                return Response.json({ error: `Foursquare API error: ${response.statusText}` }, { status: response.status });
            }

            const data = await response.json();
            
            // Transform data for frontend
            const places = data.results.map(place => ({
                fsq_id: place.fsq_id,
                name: place.name,
                category: place.categories?.[0]?.name || 'Uncategorized',
                address: place.location?.formatted_address || place.location?.address,
                city: place.location?.locality,
                country: place.location?.country,
                lat: place.location?.lat,
                lng: place.location?.lng,
                rating: place.rating,
                image_url: place.photos?.[0] ? `${place.photos[0].prefix}300x300${place.photos[0].suffix}` : null,
                website_url: place.website
            }));

            return Response.json({ places });
        }

        return Response.json({ error: "Invalid action" }, { status: 400 });

    } catch (error) {
        console.error("Function error:", error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});