import { getServiceClient, serve } from '../_shared/compat.ts';
import { clientIp, readParams } from '../_shared/proximityDb.js';
import { issueDate, slugify } from '../_shared/proximityShared.js';

// Public: "type your city". Looks the query up with Mapbox (so only real places
// get a page), finds or creates the city, and starts writing its guide if this
// week's issue doesn't exist yet. Returns {slug}; the page then polls
// proximityGuide until the guide is ready.
//
// Every new city costs a research run, so creation is limited per IP and per
// day overall (PROXIMITY_DAILY_NEW_CITIES, default 25).

const LIMITS = {
    newPerIpPerDay: 5,
    newPerDay: Number(Deno.env.get('PROXIMITY_DAILY_NEW_CITIES') || 25),
};

async function geocode(query) {
    const token = Deno.env.get('MAPBOX_ACCESS_TOKEN');
    if (!token) throw new Error('Mapbox token not configured');
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`
        + `?access_token=${token}&types=place,locality&limit=1&language=en`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Mapbox ${res.status}`);
    const feature = (await res.json()).features?.[0];
    if (!feature) return null;
    const ctx = (prefix) => (feature.context || []).find((c) => c.id.startsWith(prefix));
    return {
        mapbox_id: String(feature.id),
        name: feature.text,
        region: ctx('region')?.text ?? null,
        country: ctx('country')?.text ?? null,
        country_code: ctx('country')?.short_code?.toUpperCase() ?? null,
        lat: feature.center?.[1] ?? null,
        lng: feature.center?.[0] ?? null,
    };
}

serve(async (req) => {
    try {
        const { query } = await readParams(req);
        const q = String(query || '').trim().slice(0, 120);
        if (q.length < 2) return Response.json({ error: 'Type a city name.' }, { status: 400 });
        const db = getServiceClient();

        // Exact slug of a city we already cover: no geocoding needed.
        const direct = slugify(q);
        let { data: city } = await db.from('proximity_cities').select('slug,mapbox_id').eq('slug', direct).maybeSingle();

        if (!city) {
            const place = await geocode(q);
            if (!place?.name) return Response.json({ error: "We couldn't find that city. Try adding the country." }, { status: 404 });

            ({ data: city } = await db.from('proximity_cities').select('slug,mapbox_id').eq('mapbox_id', place.mapbox_id).maybeSingle());
            if (!city) {
                // Same name and country as a launch city (which has no Mapbox id): that's the one.
                const base = slugify(place.name);
                const { data: sameName } = await db.from('proximity_cities').select('slug,mapbox_id,country_code').eq('slug', base).maybeSingle();
                if (sameName && !sameName.mapbox_id && sameName.country_code === place.country_code) {
                    await db.from('proximity_cities').update({ mapbox_id: place.mapbox_id }).eq('slug', base);
                    city = sameName;
                }
            }

            if (!city) {
                const ip = clientIp(req);
                const dayAgo = new Date(Date.now() - 86400_000).toISOString();
                const { count: total } = await db.from('proximity_cities').select('slug', { count: 'exact', head: true }).gte('created_date', dayAgo);
                const { count: mine } = ip
                    ? await db.from('proximity_cities').select('slug', { count: 'exact', head: true }).eq('requested_ip', ip).gte('created_date', dayAgo)
                    : { count: 0 };
                if ((total ?? 0) >= LIMITS.newPerDay || (mine ?? 0) >= LIMITS.newPerIpPerDay) {
                    return Response.json({ error: "We've added a lot of new cities today. Try again tomorrow, or pick one we already cover." }, { status: 429 });
                }

                const candidates = [
                    slugify(place.name),
                    slugify(`${place.name} ${place.region || place.country || ''}`),
                    slugify(`${place.name} ${place.region || ''} ${place.country || ''}`),
                    slugify(`${place.name} ${place.mapbox_id.replace(/\D/g, '').slice(-6)}`),
                ].filter(Boolean);
                for (const slug of [...new Set(candidates)]) {
                    const { error } = await db.from('proximity_cities').insert({
                        slug,
                        name: place.name,
                        region: place.region,
                        country: place.country,
                        country_code: place.country_code,
                        lat: place.lat,
                        lng: place.lng,
                        mapbox_id: place.mapbox_id,
                        requested_ip: ip,
                        last_requested_date: new Date().toISOString(),
                    });
                    if (!error) {
                        city = { slug, mapbox_id: place.mapbox_id };
                        break;
                    }
                    if (error.code !== '23505') throw new Error(error.message); // 23505 = slug taken
                }
                if (!city) throw new Error('Could not create a page for this city');
            }
        }

        await db.from('proximity_cities').update({ last_requested_date: new Date().toISOString() }).eq('slug', city.slug);

        // Write this week's issue now if it doesn't exist yet (the lock makes repeat calls no-ops).
        const { count } = await db.from('proximity_guides').select('id', { count: 'exact', head: true })
            .eq('city_slug', city.slug).eq('issue_date', issueDate());
        if (!count) {
            const { error: startError } = await db.rpc('proximity_request_generation', { city: city.slug });
            if (startError) console.error('proximityRequestCity: could not start generation:', startError.message);
        }

        return Response.json({ slug: city.slug });
    } catch (error) {
        console.error('proximityRequestCity:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
