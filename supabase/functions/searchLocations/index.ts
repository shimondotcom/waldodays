import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { normalizePlaceCountry } from '../_shared/placeCountry.js';

export function parseMapboxFeature(feature) {
    const result = {
        city: feature.text, // Default to feature name
        state: null,
        state_code: null,
        country: null,
        country_code: null,
        lat: feature.center[1],
        lng: feature.center[0]
    };

    // If the feature is a place/locality, use it as city
    // If it's a point of interest or address, we might need to find the city in context
    
    if (feature.context) {
        for (const ctx of feature.context) {
            if (ctx.id.startsWith('place')) {
                // If the main feature wasn't a place (e.g. it was a POI), this is the city
                // But usually we search for places, so feature.text is the city
                // If feature type is not place, maybe we should take place from context?
                // For now let's assume we search for places so feature.text is fine, 
                // or if feature is address/poi, feature.text is specific, but we want city for the "city" field?
                // The user app seems to be about "Location" as in City/Region. 
                // Let's keep feature.text as the main name, but if it's just a city search, it works.
            }
            
            if (ctx.id.startsWith('region')) {
                result.state = ctx.text;
                result.state_code = ctx.short_code ? ctx.short_code.replace('US-', '') : null;
            }
            
            if (ctx.id.startsWith('country')) {
                result.country = ctx.text;
                result.country_code = ctx.short_code ? ctx.short_code.toUpperCase() : null;
            }
        }
    }

    // Special handling if the result itself is a region (state) or country, though unlikely with types=place
    if (feature.place_type.includes('region')) {
        result.state = feature.text;
        result.state_code = feature.properties?.short_code ? feature.properties.short_code.replace('US-', '') : null;
        result.city = ""; // It's a state, not a city
    }

    return normalizePlaceCountry(result);
}

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        // Optional: Check auth if you want to restrict usage
        // const user = await base44.auth.me();
        
        const { query } = await req.json();
        
        if (!query) {
             return Response.json({ locations: [] });
        }

        const token = Deno.env.get("MAPBOX_ACCESS_TOKEN");
        if (!token) {
            return Response.json({ error: "Mapbox token not configured" }, { status: 500 });
        }

        // Search for places, localities (cities), and districts
        const types = "place,locality,district"; 
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${token}&types=${types}&limit=5`;

        const response = await fetch(url);
        const data = await response.json();

        if (!data.features) {
            return Response.json({ locations: [] });
        }

        const locations = data.features.map(parseMapboxFeature);

        return Response.json({ locations });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
