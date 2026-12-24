// X (Twitter): keeps a connected person's X profile location set to the city
// they're in, e.g. "Tel Aviv, Israel". Only the city and country leave Waldo,
// the same as the email signature and Slack status (see currentPlace.ts).
// Part of Waldo Plus ('x_sync' in plans.js): X charges Waldo for every update.
//
// Server settings (Supabase function secrets), from an app in X's developer
// console set up for OAuth 2.0 as a web app, with "Read and write" permission
// and the callback URL <SITE_URL>/twitter/callback:
//   X_CLIENT_ID, X_CLIENT_SECRET
//
// Tokens live in twitter_connections, which only the service role can read.
import { currentPlace } from './currentPlace.ts';
import { SITE_URL } from './email.js';
import { canUse } from './plans.js';
import { formatLocation } from './xLocation.js';

const X_API = 'https://api.x.com';
const CALLBACK_URL = `${SITE_URL}/twitter/callback`;
// users.write changes the profile; X wants tweet.read and users.read with it;
// offline.access keeps the connection going past X's two-hour access token.
const SCOPES = 'tweet.read users.read users.write offline.access';
const REFRESH_EARLY_MS = 5 * 60 * 1000;
const CONNECT_AGAIN = 'X no longer accepts this connection. Disconnect X and connect it again.';
export const PLUS_NEEDED = 'Updating your X location is part of Waldo Plus.';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export function isConfigured(): boolean {
  return !!(Deno.env.get('X_CLIENT_ID') && Deno.env.get('X_CLIENT_SECRET'));
}

function credentials() {
  const id = Deno.env.get('X_CLIENT_ID');
  const secret = Deno.env.get('X_CLIENT_SECRET');
  if (!id || !secret) throw new Error("X isn't set up on this server yet.");
  return { id, secret };
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/** Where to send the person to approve Waldo on X (OAuth 2.0 with PKCE). */
export async function authorizationUrl(state: string, codeVerifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: credentials().id,
    redirect_uri: CALLBACK_URL,
    scope: SCOPES,
    state,
    code_challenge: base64url(new Uint8Array(digest)),
    code_challenge_method: 'S256',
  });
  // X expects %20 between scopes, not +.
  return `https://x.com/i/oauth2/authorize?${params.toString().replace(/\+/g, '%20')}`;
}

function oauthPost(path: string, params: Record<string, string>) {
  const { id, secret } = credentials();
  return fetch(`${X_API}/2/oauth2/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${encodeURIComponent(id)}:${encodeURIComponent(secret)}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params).toString(),
  });
}

async function tokenRequest(params: Record<string, string>) {
  const res = await oauthPost('token', params);
  const data: Row = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    console.error(`[twitter] token request failed (${res.status}): ${data.error || ''} ${data.error_description || ''}`);
    // invalid_request is what X answers for a used or revoked refresh token.
    const rejected = ['invalid_grant', 'invalid_request'].includes(data.error);
    throw Object.assign(new Error(`X didn't accept the sign-in (${data.error || res.status}).`), { rejected });
  }
  return {
    access_token: data.access_token as string,
    refresh_token: (data.refresh_token || null) as string | null,
    token_expires_at: new Date(Date.now() + (data.expires_in || 7200) * 1000).toISOString(),
  };
}

/** Trades the code from the redirect for tokens and which X account it is. */
export async function exchangeCode(code: string, codeVerifier: string) {
  const tokens = await tokenRequest({
    grant_type: 'authorization_code', code, redirect_uri: CALLBACK_URL, code_verifier: codeVerifier,
  });
  const me = await xApi(tokens.access_token, 'GET', '/2/users/me');
  if (!me.json.data?.id) {
    console.error(`[twitter] users/me failed (${me.status}): ${me.text}`);
    throw new Error(`X didn't say which account this is (${me.status}).`);
  }
  return { ...tokens, twitter_user_id: me.json.data.id as string, twitter_username: me.json.data.username as string };
}

/** Lets the person's tokens go when they disconnect. Never throws. */
export async function revoke(connection: Row) {
  try {
    const token = connection.refresh_token || connection.access_token;
    if (token) await oauthPost('revoke', { token });
  } catch (error) {
    console.error(`[twitter] revoke: ${(error as Error).message}`);
  }
}

/** A working access token. X's last two hours, and each refresh token works once. */
// deno-lint-ignore no-explicit-any
async function accessToken(entities: any, connection: Row): Promise<string> {
  const fresh = (c: Row) => c.token_expires_at && Date.parse(c.token_expires_at) - Date.now() > REFRESH_EARLY_MS;
  if (fresh(connection)) return connection.access_token;
  if (!connection.refresh_token) throw new Error(CONNECT_AGAIN);
  try {
    const tokens = await tokenRequest({ grant_type: 'refresh_token', refresh_token: connection.refresh_token });
    await entities.TwitterConnection.update(connection.id, {
      ...tokens, refresh_token: tokens.refresh_token || connection.refresh_token,
    });
    return tokens.access_token;
  } catch (error) {
    // deno-lint-ignore no-explicit-any
    if (!(error as any).rejected) throw error;
    // Another run (a trip change during the hourly job) may have just used it.
    const [latest] = await entities.TwitterConnection.filter({ id: connection.id });
    if (latest && latest.refresh_token !== connection.refresh_token && fresh(latest)) return latest.access_token;
    throw new Error(CONNECT_AGAIN);
  }
}

/** A call to X's v2 API as the connected person. */
async function xApi(token: string, method: 'GET' | 'PUT', path: string, body?: Row) {
  const res = await fetch(`${X_API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Row = {};
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON
  }
  return { ok: res.ok, status: res.status, json, text };
}

/** Sets the X profile location. Throws on failure. */
async function updateTwitterLocation(token: string, location: string) {
  let res = await xApi(token, 'PUT', '/2/users/me', { location });
  // X's docs say only the fields sent are changed, but also mark the display
  // name as required. If X insists on it, send back the name they already have.
  if (res.status === 400 && /\bname\b/i.test(res.text)) {
    const me = await xApi(token, 'GET', '/2/users/me');
    const name = me.json.data?.name;
    if (name) res = await xApi(token, 'PUT', '/2/users/me', { name, location });
  }
  // X can also answer 200 with only errors in it.
  if (res.ok && res.json.data?.updated !== false && !(res.json.errors?.length && !res.json.data)) return;

  console.error(`[twitter] profile update failed (${res.status}): ${res.text}`);
  if (res.status === 401) {
    throw new Error(CONNECT_AGAIN);
  }
  const detail = res.json.detail || res.json.errors?.[0]?.detail || res.json.errors?.[0]?.message || res.json.title;
  throw new Error(`X refused the update (${res.status})${detail ? `: ${detail}` : ''}`);
}

/**
 * Brings one user's X location up to date. With `force` it always calls X;
 * otherwise only when the location differs from what was last set, since
 * every call costs money.
 */
// deno-lint-ignore no-explicit-any
export async function syncUserTwitterLocation(entities: any, user: Row, { force = false } = {}) {
  const [connection] = await entities.TwitterConnection.filter({ user_id: user.id });
  if (!connection) return { status: 'not_connected' as const };
  if (!canUse(user, 'x_sync')) return { status: 'plus_needed' as const };
  if (!force && connection.auto_sync === false) return { status: 'auto_sync_off' as const };

  const events = await entities.LocationEvent.filter({ created_by: user.email });
  const location = formatLocation(currentPlace(events).location);
  if (!location) return { status: 'no_location' as const };
  if (!force && connection.last_synced_location === location) return { status: 'unchanged' as const, location };

  try {
    await updateTwitterLocation(await accessToken(entities, connection), location);
  } catch (error) {
    await entities.TwitterConnection.update(connection.id, { last_sync_error: (error as Error).message });
    throw error;
  }
  await entities.TwitterConnection.update(connection.id, {
    last_synced_location: location,
    last_synced_at: new Date().toISOString(),
    last_sync_error: null,
  });
  return { status: 'synced' as const, location };
}
