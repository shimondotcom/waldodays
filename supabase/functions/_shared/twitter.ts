// X (Twitter) helpers: OAuth 1.0a signing and keeping a connected user's X
// profile location in step with where they are on Waldo.
import OAuth from 'npm:oauth-1.0a@2.2.6';
import { createHmac } from 'node:crypto';

// X rejects a profile location longer than this.
const MAX_LOCATION_LENGTH = 30;

export function twitterOAuth() {
  const key = Deno.env.get('TWITTER_API_KEY');
  const secret = Deno.env.get('TWITTER_API_SECRET_KEY');
  if (!key || !secret) {
    throw new Error('X is not set up on the server (TWITTER_API_KEY / TWITTER_API_SECRET_KEY missing).');
  }
  return new OAuth({
    consumer: { key, secret },
    signature_method: 'HMAC-SHA1',
    hash_function(base_string: string, k: string) {
      return createHmac('sha1', k).update(base_string).digest('base64');
    },
  });
}

/** Today's date (YYYY-MM-DD) in the user's time zone, falling back to UTC. */
export function todayFor(timezone?: string | null): string {
  try {
    if (timezone) return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  } catch {
    // unknown time zone
  }
  return new Date().toISOString().split('T')[0];
}

type Place = { city?: string | null; state?: string | null; state_code?: string | null; country?: string | null; country_code?: string | null };

/** "City, State, Country", shortened until it fits X's 30-character limit. */
export function formatLocation(p: Place): string | null {
  const city = p.city?.trim();
  if (!city) return null;
  const candidates = [
    [city, p.state, p.country],
    [city, p.state_code, p.country],
    [city, p.country],
    [city, p.state_code || p.state, p.country_code],
    [city, p.country_code],
    [city],
  ].map((parts) => parts.filter((x) => x && String(x).trim()).join(', '));
  return candidates.find((c) => c.length <= MAX_LOCATION_LENGTH) || city.slice(0, MAX_LOCATION_LENGTH);
}

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

/**
 * Where the user is today: the stay that covers today (the latest-starting one
 * if several overlap), otherwise their home base, otherwise null. Private
 * stays are never put on X, since an X profile is public.
 */
export function currentPlace(user: Row, events: Row[]): Place | null {
  const today = todayFor(user.timezone);
  const active = events
    .filter((e) => e.visibility !== 'private' && e.city && e.start_date)
    .filter((e) => e.start_date <= today && (!e.end_date || e.end_date >= today))
    .sort((a, b) => (b.start_date + (b.created_date || '')).localeCompare(a.start_date + (a.created_date || '')));
  if (active.length) return active[0];
  if (user.home_city) {
    return { city: user.home_city, state: user.home_state, country: user.home_country, country_code: user.home_country_code };
  }
  return null;
}

/** Sets the X profile location with the user's tokens. Throws with X's message on failure. */
export async function updateTwitterLocation(connection: Row, location: string) {
  const oauth = twitterOAuth();
  const url = 'https://api.twitter.com/1.1/account/update_profile.json';
  const data = { location };
  const token = { key: connection.access_token, secret: connection.access_token_secret };
  const headers = oauth.toHeader(oauth.authorize({ url, method: 'POST', data }, token));
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(data).toString(),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      const json = JSON.parse(text);
      message = json.errors?.map((e: Row) => e.message).join('; ') || json.detail || json.title || text;
    } catch {
      // not JSON
    }
    console.error(`[twitter] update_profile failed (${res.status}): ${text}`);
    const err = new Error(`X refused the update (${res.status}): ${message}`);
    // deno-lint-ignore no-explicit-any
    (err as any).status = res.status;
    throw err;
  }
}

/**
 * Brings one user's X location up to date. With `force` it always calls X;
 * otherwise only when the location differs from what was last synced.
 */
// deno-lint-ignore no-explicit-any
export async function syncUserTwitterLocation(entities: any, user: Row, { force = false } = {}) {
  const connections = await entities.TwitterConnection.filter({ user_id: user.id });
  const connection = connections[0];
  if (!connection) return { status: 'not_connected' as const };
  if (!force && connection.auto_sync === false) return { status: 'auto_sync_off' as const };

  const events = await entities.LocationEvent.filter({ created_by: user.email });
  const place = currentPlace(user, events);
  const location = place ? formatLocation(place) : null;
  if (!location) return { status: 'no_location' as const };
  if (!force && connection.last_synced_location === location) return { status: 'unchanged' as const, location };

  try {
    await updateTwitterLocation(connection, location);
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
