// /sig/<profile_id>.png (rewritten here in vercel.json): a live email-signature
// image, "📍 Currently in Tel Aviv-Yafo, Israel", drawn when the mail is opened.
// It shows only trips marked public, the same as the public profile and the
// embed. Nothing about the reader is recorded: no cookies, no logging, no
// per-message id, so it can't tell who opened what or when.
import { ImageResponse } from '@vercel/og';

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

const pin = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#e0483e" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
)}`;

export function renderSignature(text) {
  const fontSize = (text.length > 44 ? 11 : text.length > 36 ? 12 : 13) * SCALE;
  const el = (type, style, children, extra = {}) => ({ type, props: { style, children, ...extra } });
  const tree = el('div', {
    display: 'flex', alignItems: 'center', width: '100%', height: '100%',
    fontSize, color: '#6b7280', fontFamily: 'Geist',
  }, [
    el('img', { width: 14 * SCALE, height: 14 * SCALE, marginRight: 4 * SCALE }, undefined, { src: pin, width: 14 * SCALE, height: 14 * SCALE }),
    el('span', { display: 'flex' }, text),
  ]);
  const image = new ImageResponse(tree, { width: WIDTH * SCALE, height: HEIGHT * SCALE });
  // ImageResponse marks its output immutable for a year, which would freeze
  // the line in mail clients; replace that. A short edge cache means a new
  // trip shows up within minutes (Gmail's image proxy may keep its own copy
  // a little longer).
  return new Response(image.body, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600',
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
