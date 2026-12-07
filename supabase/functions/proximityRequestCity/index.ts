import { getServiceClient, serve } from '../_shared/compat.ts';
import { clientIp, isEmail, readParams } from '../_shared/proximityDb.js';
import { slugify } from '../_shared/proximityShared.js';
import { normalizePlaceCountry } from '../_shared/placeCountry.js';

// Public: "Don't see your city?" Proximity covers a fixed list of cities, so
// this never creates one. If the query matches a city we cover it returns
// {slug}; otherwise it records a request (with an optional email so we can
// tell them when it launches) and returns {requested: true, label}.
// See supabase/migrations/20261201000002_proximity_requests.sql.

const LIMITS = { perIpPerDay: 10 };

/** Canonical "City, Country" from Mapbox, or null. */
async function geocode(query) {
    const token = Deno.env.get('MAPBOX_ACCESS_TOKEN');
    if (!token) return null;
    try {
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`
            + `?access_token=${token}&types=place,locality&limit=1&language=en`;
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        const feature = (await res.json()).features?.[0];
        if (!feature?.text) return null;
        const ctx = feature.context || [];
        const region = ctx.find((c) => c.id.startsWith('region'));
        const countryCtx = ctx.find((c) => c.id.startsWith('country'));
        const country = normalizePlaceCountry({
            country: countryCtx?.text, country_code: countryCtx?.short_code,
            state: region?.text, state_code: region?.short_code,
        })?.country;
        return { name: feature.text, label: country ? `${feature.text}, ${country}` : feature.text };
    } catch {
        return null;
    }
}

serve(async (req) => {
    try {
        const { query, email } = await readParams(req);
        const q = String(query || '').trim().slice(0, 120);
        if (q.length < 2) return Response.json({ error: 'Type a city name.' }, { status: 400 });
        const mail = String(email || '').trim().toLowerCase();
        if (mail && !isEmail(mail)) return Response.json({ error: 'Please enter a valid email address.' }, { status: 400 });
        const db = getServiceClient();

        const place = await geocode(q);
        const name = place?.name || q.split(',')[0].trim();
        const key = slugify(name);
        if (!key) return Response.json({ error: 'Type a city name.' }, { status: 400 });

        // A city we already cover (by slug or name).
        let { data: covered } = await db.from('proximity_cities').select('slug,name').eq('slug', key).maybeSingle();
        if (!covered) {
            ({ data: covered } = await db.from('proximity_cities').select('slug,name')
                .ilike('name', name.replace(/[%_\\]/g, '')).limit(1).maybeSingle());
        }
        if (covered) return Response.json({ slug: covered.slug, name: covered.name });

        const ip = clientIp(req);
        if (ip) {
            const { count } = await db.from('proximity_city_requests').select('id', { count: 'exact', head: true })
                .eq('ip', ip).gte('created_date', new Date(Date.now() - 86400_000).toISOString());
            if ((count ?? 0) >= LIMITS.perIpPerDay) {
                return Response.json({ error: "Thanks, we've got your requests. Try again tomorrow." }, { status: 429 });
            }
        }
        const label = place?.label || q;
        const { error } = await db.from('proximity_city_requests').insert({ query: q, label, city_key: key, email: mail || null, ip });
        if (error) throw new Error(error.message);
        return Response.json({ requested: true, label });
    } catch (error) {
        console.error('proximityRequestCity:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
