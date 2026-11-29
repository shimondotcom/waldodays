import { createClientFromRequest, serve } from '../_shared/compat.ts';

serve(async (req) => {
    try {
        const token = Deno.env.get("MAPBOX_ACCESS_TOKEN");
        return Response.json({ token });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
