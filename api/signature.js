// /sig/<profile_id>.png (rewritten here in vercel.json): a live email-signature
// image, "📍 Currently in Tel Aviv-Yafo, Israel", drawn when the mail is opened.
// It shows only the city you're in now (trips stay private), the same line as
// the public profile and the embed. Nothing about the reader is recorded: no cookies, no logging, no
// per-message id, so it can't tell who opened what or when.
import { ImageResponse } from '@vercel/og';

// Runs on the edge runtime (no Node cold start, and @vercel/og's image engine
// loads in milliseconds there) and in Frankfurt, next to the Supabase database,
// so the location lookup doesn't cross the Atlantic.
export const config = { runtime: 'edge', regions: ['fra1'] };

const SCALE = 2; // drawn at 2x so it stays sharp on retina screens
export const WIDTH = 320; // display size, matched by the <img> in the signature
export const HEIGHT = 22;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://auth.waldo.community';
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || '';

async function currentLocation(profileId) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/getCurrentLocation`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(SUPABASE_KEY ? { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } : {}),
    },
    body: JSON.stringify({ profile_id: profileId }),
  });
  if (!res.ok) return null;
  return res.json();
}

export function signatureText(loc) {
  if (!loc?.city && !loc?.country) return 'Somewhere in the world';
  const place = [loc.city, loc.country].filter(Boolean).join(', ');
  return `${loc.is_current ? 'Currently in' : 'Last seen in'} ${place}`;
}

// The 📍 emoji, drawn from Twemoji (CC-BY 4.0, https://github.com/jdecked/twemoji)
// so it looks the same in every mail client.
const pin = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><ellipse cx="18" cy="34.5" fill="#292F33" rx="4" ry="1.5"/><path fill="#99AAB5" d="M14.339 10.725S16.894 34.998 18.001 35c1.106.001 3.66-24.275 3.66-24.275h-7.322z"/><circle cx="18" cy="8" r="8" fill="#DD2E44"/></svg>',
)}`;

export function renderSignature(text) {
  const fontSize = (text.length > 44 ? 11 : text.length > 36 ? 12 : 13) * SCALE;
  const el = (type, style, children, extra = {}) => ({ type, props: { style, children, ...extra } });
  const tree = el('div', {
    display: 'flex', alignItems: 'center', width: '100%', height: '100%',
    fontSize, color: '#6b7280', fontFamily: 'Geist',
  }, [
    el('img', { width: 15 * SCALE, height: 15 * SCALE, marginRight: 4 * SCALE }, undefined, { src: pin, width: 15 * SCALE, height: 15 * SCALE }),
    el('span', { display: 'flex' }, text),
  ]);
  const image = new ImageResponse(tree, { width: WIDTH * SCALE, height: HEIGHT * SCALE });
  // ImageResponse marks its output immutable for a year, which would freeze
  // the line in mail clients; replace that. The CDN treats a copy as fresh for
  // 10 minutes, so a new trip shows up within minutes; after that it keeps
  // serving the cached copy instantly for up to a week while it redraws in the
  // background, so a reader never waits on a fresh render unless nobody has
  // opened the signature for a week (Gmail's image proxy may keep its own copy
  // a little longer).
  return new Response(image.body, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=604800',
    },
  });
}

export async function GET(request) {
  const url = new URL(request.url);
  const profileId = (url.searchParams.get('file') || url.searchParams.get('id') || '')
    .replace(/\.png$/i, '')
    .replace(/[^a-z0-9_-]/gi, '')
    .slice(0, 40);
  let loc = null;
  if (profileId) {
    try { loc = await currentLocation(profileId); } catch { loc = null; }
  }
  return renderSignature(signatureText(loc));
}
