import { getServiceClient, serve } from '../_shared/compat.ts';
import { GUIDE_SUMMARY_COLUMNS, PUBLIC_CITY_COLUMNS } from '../_shared/proximityDb.js';

// Public: every city with at least one Proximity guide, and its latest issue.
// Used by /proximity, the sitemap and the server-rendered pages.
serve(async () => {
    try {
        const db = getServiceClient();
        const [{ data: cities, error }, { data: guides, error: guidesError }] = await Promise.all([
            db.from('proximity_cities').select(PUBLIC_CITY_COLUMNS),
            db.from('proximity_guides').select(`city_slug,${GUIDE_SUMMARY_COLUMNS}`)
                .gte('issue_date', new Date(Date.now() - 120 * 86400_000).toISOString().slice(0, 10))
                .order('issue_date', { ascending: false }),
        ]);
        if (error || guidesError) throw new Error((error || guidesError).message);

        const latest = {};
        for (const g of guides) latest[g.city_slug] ??= g;
        const list = cities
            .filter((c) => latest[c.slug] || c.featured)
            .map((c) => ({ ...c, latest: latest[c.slug] ? { ...latest[c.slug], city_slug: undefined } : null }))
            .sort((a, b) => Number(b.featured) - Number(a.featured) || a.sort_order - b.sort_order || a.name.localeCompare(b.name));
        return Response.json({ cities: list }, { headers: { 'Cache-Control': 'public, max-age=300' } });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
