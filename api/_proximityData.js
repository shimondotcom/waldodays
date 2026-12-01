// Reads Proximity data for the Vercel functions through the public edge functions.
const FUNCTIONS = `${(process.env.VITE_SUPABASE_URL || 'https://auth.waldo.community').replace(/\/$/, '')}/functions/v1`;
const KEY = process.env.VITE_SUPABASE_ANON_KEY;

export async function callFunction(name, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${FUNCTIONS}/${name}${qs ? `?${qs}` : ''}`, {
    headers: KEY ? { apikey: KEY } : {},
    signal: AbortSignal.timeout(8000),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}
