import { getServiceClient, serve } from '../_shared/compat.ts';
import { GUIDE_SUMMARY_COLUMNS, PUBLIC_CITY_COLUMNS, isSlug, readParams } from '../_shared/proximityDb.js';

// Public: one city's guide (the latest, or a past issue) plus its list of issues.
// status: "ready" (guide present), "generating" (the first issue is being
// written right now), "unavailable" (nothing yet and nothing in progress).
serve(async (req) => {
    try {
        const { slug, issue } = await readParams(req);
        if (!isSlug(slug)) return Response.json({ error: 'Unknown city' }, { status: 404 });
        const db = getServiceClient();

        const { data: city, error } = await db.from('proximity_cities')
            .select(`${PUBLIC_CITY_COLUMNS},generating_since,last_error`).eq('slug', slug).maybeSingle();
        if (error) throw new Error(error.message);
        if (!city) return Response.json({ error: 'Unknown city' }, { status: 404 });

        let query = db.from('proximity_guides').select('*').eq('city_slug', slug);
        if (issue) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(issue)) return Response.json({ error: 'Unknown issue' }, { status: 404 });
            query = query.eq('issue_date', issue);
        }
        const [{ data: guides }, { data: issues }] = await Promise.all([
            query.order('issue_date', { ascending: false }).limit(1),
            db.from('proximity_guides').select(GUIDE_SUMMARY_COLUMNS).eq('city_slug', slug)
                .order('issue_date', { ascending: false }).limit(52),
        ]);
        const guide = guides?.[0] ?? null;
        if (issue && !guide) return Response.json({ error: 'Unknown issue' }, { status: 404 });

        const generating = !!city.generating_since && Date.now() - Date.parse(city.generating_since) < 15 * 60_000;
        const { generating_since: _g, last_error: _e, ...publicCity } = city;
        const status = guide ? 'ready' : generating ? 'generating' : 'unavailable';
        if (guide) delete guide.usage;
        return Response.json(
            { city: publicCity, guide, issues: issues ?? [], status, refreshing: !!guide && generating },
            { headers: { 'Cache-Control': guide && !generating ? 'public, max-age=300' : 'no-store' } },
        );
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
