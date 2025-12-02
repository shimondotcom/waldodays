import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

export default Deno.serve(async (req) => {
    try {
        if (req.method !== 'POST') {
            return new Response('Method not allowed', { status: 405 });
        }

        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { action, query, near, ll, fsq_id } = await req.json();
        const apiKey = Deno.env.get("FOURSQUARE_API_KEY");

        if (!apiKey) {
            return Response.json({ error: "Configuration error: API Key missing" }, { status: 500 });
        }

        const headers = {
            'Authorization': apiKey,
            'accept': 'application/json'
        };

        if (action === 'search') {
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