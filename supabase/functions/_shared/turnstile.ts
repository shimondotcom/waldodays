// Cloudflare Turnstile check for public sign-up forms.
// Until TURNSTILE_SECRET_KEY is set every request passes, so forms keep working;
// once it is set, a missing or invalid token fails.
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export function turnstileEnabled(): boolean {
  return Boolean(Deno.env.get('TURNSTILE_SECRET_KEY'));
}

export async function verifyTurnstile(token: unknown, ip?: string | null): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) return true;
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch(VERIFY_URL, { method: 'POST', body: form });
    const data = await res.json();
    return data?.success === true;
  } catch (e) {
    console.error('[turnstile] verify failed:', (e as Error).message);
    return false;
  }
}
