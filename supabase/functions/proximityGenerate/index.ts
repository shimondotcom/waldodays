import { serve } from '../_shared/compat.ts';
import { generateGuide, inBackground } from '../_shared/proximity.ts';
import { isSlug } from '../_shared/proximityDb.js';

// Writes this week's Proximity guide for one city. Called by the
// proximity-generate cron job (public.proximity_dispatch_generation) with
// {"slug": "..."}; add "force": true to rewrite an existing issue. The work runs
// in the background so the scheduler's HTTP call returns at once.
serve(async (req) => {
    const { slug, force } = await req.json().catch(() => ({}));
    if (!isSlug(slug)) return Response.json({ error: 'slug is required' }, { status: 400 });
    inBackground(generateGuide(slug, { force: force === true }));
    return Response.json({ started: true, slug }, { status: 202 });
}, { internal: true });
