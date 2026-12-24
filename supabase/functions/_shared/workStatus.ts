// Work chat status: keeps a connected person's Slack status and Roam status
// bubble set to the city they're in, e.g. "🇮🇱 Tel Aviv, Israel". Only the
// city and country leave Waldo, the same as the email signature and profile
// page (see currentPlace.ts). Each person turns it on for themselves.
// The location on a GitHub profile works the same way, so it lives here too.
//
// Server settings (Supabase function secrets):
//   SLACK_CLIENT_ID, SLACK_CLIENT_SECRET   Slack app (docs/work-chat-setup.md)
//   ROAM_CLIENT_ID, ROAM_CLIENT_SECRET     Roam OAuth app
//   GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET GitHub OAuth app (docs/github-location-setup.md)
//   WORK_STATUS_REDIRECT_URL               optional, default <SITE_URL>/status/callback
//
// Tokens live in status_connections, which only the service role can read.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { SITE_URL } from './email.js';
import { currentPlace } from './currentPlace.ts';

export type Provider = 'slack' | 'roam' | 'github';
export const PROVIDERS: Provider[] = ['slack', 'roam', 'github'];

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

// Roam bubbles expire after 24 hours at most, so the hourly job sets them
// again once they're this old, even when the city hasn't changed.
const ROAM_TTL_SECONDS = 86400;
const ROAM_REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;
const ROAM_MAX_TEXT = 20;

// A GitHub access token lasts 8 hours and its refresh token 6 months, and
// GitHub is only called when the city changes. Someone who stays put that long
// would be cut off, so the hourly job renews tokens unused for this long.
const GITHUB_RENEW_AFTER_MS = 60 * 24 * 60 * 60 * 1000;

export function redirectUrl(): string {
  return Deno.env.get('WORK_STATUS_REDIRECT_URL') || `${SITE_URL}/status/callback`;
}

export function isConfigured(provider: Provider): boolean {
  const prefix = provider.toUpperCase();
  return !!(Deno.env.get(`${prefix}_CLIENT_ID`) && Deno.env.get(`${prefix}_CLIENT_SECRET`));
}

function credentials(provider: Provider) {
  const prefix = provider.toUpperCase();
  const id = Deno.env.get(`${prefix}_CLIENT_ID`);
  const secret = Deno.env.get(`${prefix}_CLIENT_SECRET`);
  if (!id || !secret) throw new Error(`${label(provider)} isn't set up on this server yet.`);
  return { id, secret };
}

export function label(provider: Provider): string {
  return { slack: 'Slack', roam: 'Roam', github: 'GitHub' }[provider];
}

/** "🇮🇱" for "IL"; empty when there's no two-letter code. */
export function flagEmoji(code?: string | null): string {
  const cc = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return '';
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export type Place = { city: string; country: string | null; country_code: string | null };

/** The city to show, or null when the person has no confirmed trip yet. */
export function placeForEvents(events: Row[]): Place | null {
  const { location } = currentPlace(events);
  const city = location?.city?.trim();
  if (!city) return null;
  return { city, country: location.country?.trim() || null, country_code: location.country_code || null };
}

/** What Waldo writes, per provider. `key` is what's compared to skip unchanged updates. */
export function statusFor(provider: Provider, place: Place) {
  if (provider === 'slack') {
    const text = [place.city, place.country].filter(Boolean).join(', ').slice(0, 100);
    const cc = (place.country_code || '').toLowerCase();
    const emoji = /^[a-z]{2}$/.test(cc) ? `:flag-${cc}:` : ':round_pushpin:';
    return { key: `${emoji} ${text}`, text, emoji };
  }
  if (provider === 'github') {
    const text = [place.city, place.country].filter(Boolean).join(', ').slice(0, 100);
    return { key: text, text, emoji: null };
  }
  // Roam: at most 20 characters, and a flag counts as two.
  const flag = flagEmoji(place.country_code);
  const prefix = flag ? `${flag} ` : '';
  const room = ROAM_MAX_TEXT - [...prefix].length;
  const options = [[place.city, place.country].filter(Boolean).join(', '), place.city];
  const body = options.find((o) => [...o].length <= room) || [...place.city].slice(0, room).join('');
  const text = `${prefix}${body}`;
  return { key: text, text, emoji: null };
}

// ---- OAuth ---------------------------------------------------------------

export async function authorizationUrl(provider: Provider, state: string, codeVerifier: string): Promise<string> {
  const { id } = credentials(provider);
  if (provider === 'github') {
    // An OAuth app, not a GitHub App: GitHub refused PATCH /user from a GitHub
    // App that people only approve and don't install, even with its Profile
    // permission. 'user' is the narrowest scope that can edit a profile.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
    const params = new URLSearchParams({
      client_id: id,
      redirect_uri: redirectUrl(),
      scope: 'user',
      state,
      code_challenge: btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
      code_challenge_method: 'S256',
    });
    return `https://github.com/login/oauth/authorize?${params}`;
  }
  if (provider === 'slack') {
    // A user token only (no bot): Slack lets an app change someone's status
    // only with their own token. profile:read lets Waldo leave a status they
    // typed themselves (like "In a meeting") alone.
    const params = new URLSearchParams({
      client_id: id,
      user_scope: 'users.profile:read,users.profile:write',
      redirect_uri: redirectUrl(),
      state,
    });
    return `https://slack.com/oauth/v2/authorize?${params}`;
  }
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: id,
    redirect_uri: redirectUrl(),
    scope: 'user:read user:write.statusBubble',
    state,
  });
  return `https://ro.am/oauth/authorize?${params}`;
}

/** Trades the code from the redirect for tokens and who the account is. */
export async function exchangeCode(provider: Provider, code: string, codeVerifier?: string | null) {
  const { id, secret } = credentials(provider);
  if (provider === 'github') {
    const tokens = await githubTokenRequest({
      code, redirect_uri: redirectUrl(), ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
    });
    const me = await githubApi(tokens.access_token, 'GET', '/user');
    return { account_id: String(me.id || ''), account_name: me.login, external_user_id: String(me.id || ''), ...tokens };
  }
  if (provider === 'slack') {
    const res = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: id, client_secret: secret, code, redirect_uri: redirectUrl() }),
    });
    const data = await res.json();
    if (!data.ok || !data.authed_user?.access_token) {
      throw new Error(`Slack didn't finish connecting (${data.error || res.status}).`);
    }
    return {
      account_id: data.team?.id || data.enterprise?.id || '',
      account_name: data.team?.name || data.enterprise?.name || 'Slack',
      external_user_id: data.authed_user.id,
      access_token: data.authed_user.access_token,
      refresh_token: data.authed_user.refresh_token || null,
      token_expires_at: data.authed_user.expires_in
        ? new Date(Date.now() + data.authed_user.expires_in * 1000).toISOString()
        : null,
    };
  }

  const tokens = await roamTokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUrl(), client_id: id, client_secret: secret });
  const info = await roamApi(tokens.access_token, 'GET', '/token.info');
  return {
    account_id: info.roam?.id || '',
    account_name: info.roam?.name || 'Roam',
    external_user_id: info.user?.id,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token || null,
    token_expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
  };
}

/** Lets the person's token go when they disconnect. Never throws. */
export async function revoke(db: SupabaseClient, conn: Row) {
  try {
    if (conn.provider === 'github') {
      const { id, secret } = credentials('github');
      const token = await githubToken(db, conn);
      const res = await fetch(`https://api.github.com/applications/${id}/grant`, {
        method: 'DELETE',
        headers: { ...GITHUB_HEADERS, Authorization: `Basic ${btoa(`${id}:${secret}`)}` },
        body: JSON.stringify({ access_token: token }),
      });
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    }
    if (conn.provider === 'slack') {
      await fetch('https://slack.com/api/auth.revoke', {
        method: 'POST',
        headers: { Authorization: `Bearer ${conn.access_token}` },
      });
    }
    // Roam has no revoke endpoint in its docs; the person can remove the app
    // in Roam. Clearing the bubble is the visible part.
  } catch (error) {
    console.error(`[workStatus] revoke ${conn.provider}: ${(error as Error).message}`);
  }
}

// ---- Slack ---------------------------------------------------------------

async function slackCall(token: string, method: string, body?: Row) {
  const res = await fetch(`https://slack.com/api/${method}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({ ok: false, error: `http_${res.status}` }));
  if (!data.ok) {
    const err = new Error(`Slack refused the update (${data.error})`);
    // deno-lint-ignore no-explicit-any
    (err as any).code = data.error;
    throw err;
  }
  return data;
}

const SLACK_GONE = ['invalid_auth', 'token_revoked', 'account_inactive', 'not_authed', 'token_expired'];

async function setSlackStatus(conn: Row, status: { text: string; emoji: string | null; key: string }, { force = false } = {}) {
  // Someone who typed their own status (on holiday, in a meeting) keeps it:
  // Waldo only replaces an empty status or the one it set last time.
  if (!force) {
    const { profile } = await slackCall(conn.access_token, 'users.profile.get');
    const current = `${profile?.status_emoji || ''} ${profile?.status_text || ''}`.trim();
    const mine = (conn.last_synced_status || '').trim();
    if (current && current !== mine) return { status: 'kept_theirs' as const };
  }
  const send = (emoji: string | null) => slackCall(conn.access_token, 'users.profile.set', {
    profile: { status_text: status.text, status_emoji: emoji || ':round_pushpin:', status_expiration: 0 },
  });
  try {
    await send(status.emoji);
  } catch (error) {
    // A few countries have no :flag-xx: emoji in Slack.
    // deno-lint-ignore no-explicit-any
    if (!/emoji/i.test((error as any).code || '')) throw error;
    await send(':round_pushpin:');
    return { status: 'synced' as const, key: `:round_pushpin: ${status.text}` };
  }
  return { status: 'synced' as const, key: status.key };
}

async function clearSlackStatus(conn: Row) {
  const { profile } = await slackCall(conn.access_token, 'users.profile.get');
  const current = `${profile?.status_emoji || ''} ${profile?.status_text || ''}`.trim();
  if (current && current === (conn.last_synced_status || '').trim()) {
    await slackCall(conn.access_token, 'users.profile.set', { profile: { status_text: '', status_emoji: '', status_expiration: 0 } });
  }
}

// ---- Roam ----------------------------------------------------------------

async function roamTokenRequest(params: Record<string, string>) {
  const res = await fetch('https://ro.am/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const err = new Error(`Roam didn't accept the sign-in (${data.error || res.status}).`);
    // deno-lint-ignore no-explicit-any
    (err as any).code = data.error || 'invalid_grant';
    throw err;
  }
  return data;
}

async function roamApi(token: string, method: 'GET' | 'POST', path: string, body?: Row) {
  const res = await fetch(`https://api.ro.am/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Roam refused the update (${data.error || res.status})`);
    // deno-lint-ignore no-explicit-any
    (err as any).code = res.status === 401 ? 'invalid_auth' : (data.error || `http_${res.status}`);
    throw err;
  }
  return data;
}

/** A Roam access token lasts 7 days; refresh it a day early. */
async function roamToken(db: SupabaseClient, conn: Row): Promise<string> {
  const expires = conn.token_expires_at ? Date.parse(conn.token_expires_at) : 0;
  if (expires && expires - Date.now() > 24 * 60 * 60 * 1000) return conn.access_token;
  if (!conn.refresh_token) return conn.access_token;
  const { id, secret } = credentials('roam');
  const tokens = await roamTokenRequest({ grant_type: 'refresh_token', refresh_token: conn.refresh_token, client_id: id, client_secret: secret });
  const update = {
    access_token: tokens.access_token,
    // Roam may rotate the refresh token; keep the newest.
    refresh_token: tokens.refresh_token || conn.refresh_token,
    token_expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
  };
  await db.from('status_connections').update(update).eq('id', conn.id);
  Object.assign(conn, update);
  return tokens.access_token;
}

// ---- GitHub --------------------------------------------------------------

const GITHUB_HEADERS = {
  Accept: 'application/vnd.github+json',
  'Content-Type': 'application/json',
  'User-Agent': 'Waldo',
  'X-GitHub-Api-Version': '2022-11-28',
};

async function githubTokenRequest(params: Record<string, string>) {
  const { id, secret } = credentials('github');
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Waldo' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...params }),
  });
  // GitHub answers 200 with an "error" when it refuses.
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const err = new Error(`GitHub didn't accept the sign-in (${data.error || res.status}).`);
    // deno-lint-ignore no-explicit-any
    (err as any).code = data.error === 'bad_refresh_token' ? 'invalid_grant' : (data.error || `http_${res.status}`);
    throw err;
  }
  return {
    access_token: data.access_token as string,
    // Neither is sent when the app has expiring tokens turned off.
    refresh_token: (data.refresh_token || null) as string | null,
    token_expires_at: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : null,
  };
}

async function githubApi(token: string, method: 'GET' | 'PATCH', path: string, body?: Row) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: { ...GITHUB_HEADERS, Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`GitHub refused the update (${data.message || res.status})`);
    // deno-lint-ignore no-explicit-any
    (err as any).code = res.status === 401 ? 'invalid_auth' : `http_${res.status}`;
    throw err;
  }
  return data;
}

/** A working access token. Each refresh token works once, so the new one is saved first. */
async function githubToken(db: SupabaseClient, conn: Row): Promise<string> {
  const fresh = (c: Row) => !c.token_expires_at || Date.parse(c.token_expires_at) - Date.now() > 5 * 60 * 1000;
  if (fresh(conn) || !conn.refresh_token) return conn.access_token;
  try {
    const update = await githubTokenRequest({ grant_type: 'refresh_token', refresh_token: conn.refresh_token });
    const { error } = await db.from('status_connections').update(update).eq('id', conn.id);
    if (error) throw new Error(error.message);
    Object.assign(conn, update);
  } catch (error) {
    // deno-lint-ignore no-explicit-any
    if ((error as any).code !== 'invalid_grant') throw error;
    // Another run (a trip change during the hourly job) may have just used it.
    const { data: latest } = await db.from('status_connections').select('*').eq('id', conn.id).maybeSingle();
    if (!latest || latest.refresh_token === conn.refresh_token || !fresh(latest)) throw error;
    Object.assign(conn, latest);
  }
  return conn.access_token;
}

// ---- Sync ----------------------------------------------------------------

/**
 * Brings one connection up to date. Without `force` it skips the call when
 * nothing changed (Roam: unless the bubble is about to expire), and in Slack
 * it leaves a status the person typed themselves.
 */
export async function syncConnection(db: SupabaseClient, conn: Row, place: Place | null, { force = false } = {}) {
  if (!force && conn.auto_sync === false) return { status: 'auto_sync_off' as const };
  if (!place) return { status: 'no_location' as const };
  const provider = conn.provider as Provider;
  const wanted = statusFor(provider, place);

  const fresh = conn.last_synced_at && Date.now() - Date.parse(conn.last_synced_at) < ROAM_REFRESH_AFTER_MS;
  const unchanged = conn.last_synced_status === wanted.key && conn.status === 'active';
  const renew = provider === 'github' && conn.refresh_token && conn.token_expires_at
    && Date.now() - Date.parse(conn.token_expires_at) > GITHUB_RENEW_AFTER_MS;
  if (!force && unchanged && !renew && (provider !== 'roam' || fresh)) {
    return { status: 'unchanged' as const, text: wanted.text };
  }

  try {
    let key = wanted.key;
    if (provider === 'slack') {
      const result = await setSlackStatus(conn, wanted, { force });
      if (result.status === 'kept_theirs') {
        await db.from('status_connections').update({ last_sync_error: null, status: 'active' }).eq('id', conn.id);
        return { status: 'kept_theirs' as const, text: wanted.text };
      }
      key = result.key;
    } else if (provider === 'github') {
      await githubApi(await githubToken(db, conn), 'PATCH', '/user', { location: wanted.text });
    } else {
      const token = await roamToken(db, conn);
      await roamApi(token, 'POST', '/user.statusBubble.set', {
        userId: conn.external_user_id,
        text: wanted.text,
        ttlSeconds: ROAM_TTL_SECONDS,
      });
    }
    await db.from('status_connections').update({
      last_synced_status: key,
      last_synced_at: new Date().toISOString(),
      last_sync_error: null,
      status: 'active',
    }).eq('id', conn.id);
    return { status: 'synced' as const, text: wanted.text };
  } catch (error) {
    // deno-lint-ignore no-explicit-any
    const code = (error as any).code || '';
    const gone = SLACK_GONE.includes(code) || code === 'invalid_grant';
    await db.from('status_connections').update({
      last_sync_error: gone ? `${label(provider)} disconnected Waldo. Connect it again to keep your ${provider === 'github' ? 'location' : 'status'} up to date.` : (error as Error).message,
      status: gone ? 'revoked' : 'error',
    }).eq('id', conn.id);
    throw error;
  }
}

/**
 * Takes Waldo's status off again (when disconnecting). Never throws. A GitHub
 * profile keeps its last city, like X: it's a profile field, not a status.
 */
export async function clearStatus(db: SupabaseClient, conn: Row) {
  if (conn.provider === 'github') return;
  try {
    if (conn.provider === 'slack') await clearSlackStatus(conn);
    else {
      const token = await roamToken(db, conn);
      await roamApi(token, 'POST', '/user.statusBubble.clear', { userId: conn.external_user_id });
    }
  } catch (error) {
    console.error(`[workStatus] clear ${conn.provider}: ${(error as Error).message}`);
  }
}

/** A user's connections (all, or only some apps'), brought up to date. Errors are reported per connection. */
export async function syncUser(db: SupabaseClient, user: Row, { force = false, providers = PROVIDERS } = {}) {
  const { data: conns } = await db.from('status_connections').select('*').eq('user_id', user.id).in('provider', providers);
  if (!conns?.length) return [];
  const { data: events } = await db.from('location_events').select('*').eq('created_by_id', user.id);
  const place = placeForEvents(events || []);
  const results = [];
  for (const conn of conns) {
    if (!force && conn.status === 'revoked') {
      results.push({ id: conn.id, provider: conn.provider, status: 'revoked' });
      continue;
    }
    try {
      results.push({ id: conn.id, provider: conn.provider, ...(await syncConnection(db, conn, place, { force })) });
    } catch (error) {
      console.error(`[workStatus] ${conn.provider} ${conn.id}: ${(error as Error).message}`);
      results.push({ id: conn.id, provider: conn.provider, status: 'error', error: (error as Error).message });
    }
  }
  return results;
}
