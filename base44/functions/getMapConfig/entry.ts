import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const token = Deno.env.get("MAPBOX_ACCESS_TOKEN");
        return Response.json({ token });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});