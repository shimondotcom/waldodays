import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

export default Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { url } = await req.json();
        
        if (!url) {
            return Response.json({ error: 'URL is required' }, { status: 400 });
        }

        // Use LLM to extract place details from the URL
        const extractionRes = await base44.integrations.Core.InvokeLLM({
            prompt: `I have a map URL: "${url}". 
            Please extract the Place Name, City, and Country from this URL. 
            If the URL contains coordinates, extract them too.
            If you need to, use your internal knowledge about the URL format or parameters.
            Return a JSON object.`,
            response_json_schema: {
                type: "object",
                properties: {
                    name: { type: "string" },
                    city: { type: "string" },
                    country: { type: "string" },
                    lat: { type: "number" },
                    lng: { type: "number" }
                },
                required: ["name"]
            }
        });

        const placeDetails = extractionRes;

        if (!placeDetails || !placeDetails.name) {
            return Response.json({ error: 'Could not resolve place details from URL' }, { status: 404 });
        }

        // Now search Foursquare for this place to get the FSQ ID and proper data
        // We can reuse the existing foursquare function logic or call the API directly.
        // Since we can't easily "import" the other function code, we'll call the foursquare function via SDK if possible, 
        // or just reimplement the search call here.
        // Reimplementing search is safer and self-contained.
        
        const searchParams = new URLSearchParams({
            query: placeDetails.name,
            limit: '1'
        });
        
        if (placeDetails.lat && placeDetails.lng) {
            searchParams.append('ll', `${placeDetails.lat},${placeDetails.lng}`);
        } else if (placeDetails.city) {
            searchParams.append('near', `${placeDetails.city}, ${placeDetails.country || ''}`);
        } else {
            // Fallback if no location info
             searchParams.append('near', 'global'); // Foursquare API needs 'll' or 'near' usually, but let's try.
        }

        const fsqApiKey = Deno.env.get("FOURSQUARE_API_KEY");
        const response = await fetch(`https://api.foursquare.com/v3/places/search?${searchParams.toString()}`, {
            headers: {
                'Authorization': fsqApiKey,
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            console.error("FSQ Error", await response.text());
            return Response.json({ error: 'Failed to find place in Foursquare' }, { status: 500 });
        }

        const data = await response.json();
        const candidate = data.results?.[0];

        if (!candidate) {
            return Response.json({ error: 'Place not found in Foursquare' }, { status: 404 });
        }

        // Get full details including photos
        const detailsRes = await fetch(`https://api.foursquare.com/v3/places/${candidate.fsq_id}?fields=fsq_id,name,categories,location,rating,website,photos`, {
             headers: {
                'Authorization': fsqApiKey,
                'Accept': 'application/json'
            }
        });
        
        const details = await detailsRes.json();
        
        // Format like the existing search
        const formattedPlace = {
            fsq_id: details.fsq_id,
            name: details.name,
            category: details.categories?.[0]?.name || 'Place',
            address: details.location?.address || '',
            city: details.location?.locality || '',
            country: details.location?.country || '',
            lat: details.location?.lat,
            lng: details.location?.lng,
            rating: details.rating ? details.rating / 10 * 10 : null, // keeping scale
            image_url: details.photos?.[0] ? `${details.photos[0].prefix}original${details.photos[0].suffix}` : null,
            website_url: details.website
        };

        return Response.json({ place: formattedPlace });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});