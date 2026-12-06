// One-click unsubscribe from the weekly "share your week" reminder, without
// signing in and without storing a token: the link carries the user id and an
// HMAC of it, keyed with the service role key (never sent to browsers).
import { SITE_URL } from './email.js';

const encoder = new TextEncoder();

async function sign(userId: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`weekly-reminder:${userId}`)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}

export async function reminderUnsubscribeUrl(userId: string): Promise<string> {
  const params = new URLSearchParams({ type: 'reminder', u: userId, t: await sign(userId) });
  return `${SITE_URL}/Unsubscribe?${params}`;
}

/** True when `token` is the one in this user's unsubscribe link. */
export async function checkReminderToken(userId: string, token: string): Promise<boolean> {
  if (!userId || !token) return false;
  const expected = await sign(userId);
  if (token.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
