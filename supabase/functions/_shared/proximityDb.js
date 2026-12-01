// Small helpers for the public Proximity edge functions.

/** Columns of proximity_cities that are safe to send to the browser. */
export const PUBLIC_CITY_COLUMNS = 'slug,name,region,country,country_code,lat,lng,timezone,featured,sort_order';
export const GUIDE_SUMMARY_COLUMNS = 'issue_date,period_start,period_end,headline';

export const isEmail = (s) => typeof s === 'string' && s.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(s);

export function newToken() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const clientIp = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;

export const isSlug = (s) => typeof s === 'string' && s.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);

/** Reads the JSON body, or the query string for GET requests. */
export async function readParams(req) {
    if (req.method === 'GET') return Object.fromEntries(new URL(req.url).searchParams);
    try {
        return await req.json();
    } catch {
        return {};
    }
}
