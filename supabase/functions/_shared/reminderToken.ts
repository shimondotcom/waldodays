// One-click unsubscribe from a Waldo user's own emails (the weekly "share your
// week" reminder, or day-limit alerts), without signing in and without storing
// a token: the link carries the user id and an HMAC of it, keyed with the
// service role key (never sent to browsers).
import { SITE_URL } from './email.js';

const encoder = new TextEncoder();

export type ReminderType = 'reminder' | 'limits';

const PURPOSE: Record<ReminderType, string> = { reminder: 'weekly-reminder', limits: 'limit-alerts' };

async function sign(userId: string, type: ReminderType = 'reminder'): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${PURPOSE[type]}:${userId}`)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}

export async function reminderUnsubscribeUrl(userId: string, type: ReminderType = 'reminder'): Promise<string> {
  const params = new URLSearchParams({ type, u: userId, t: await sign(userId, type) });
  return `${SITE_URL}/Unsubscribe?${params}`;
}

/** True when `token` is the one in this user's unsubscribe link. */
export async function checkReminderToken(userId: string, token: string, type: ReminderType = 'reminder'): Promise<boolean> {
  if (!userId || !token || !PURPOSE[type]) return false;
  const expected = await sign(userId, type);
  if (token.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
