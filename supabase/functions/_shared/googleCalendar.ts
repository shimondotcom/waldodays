// Google Calendar: OAuth, reading events and saving the trips found in them
// (detection itself is in calendarTrips.js). Used by googleCalendarConnect,
// googleCalendar and syncGoogleCalendars.
//
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, MAPBOX_ACCESS_TOKEN.
// Optional: GOOGLE_CALENDAR_REDIRECT_URL (default <SITE_URL>/google/callback).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { SITE_URL } from './email.js';
import { addDays, buildTrips, findSignals, isHome, overlaps } from './calendarTrips.js';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/calendar/v3';

export const SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
];

// How far back and ahead each sync reads. Past trips fill in the journal and
// the days-per-country count; they're never emailed.
const PAST_DAYS = 365;
const FUTURE_DAYS = 365;

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

export function redirectUrl(): string {
  return Deno.env.get('GOOGLE_CALENDAR_REDIRECT_URL') || `${SITE_URL}/google/callback`;
}

export function authorizationUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env('GOOGLE_CLIENT_ID'),
    redirect_uri: redirectUrl(),
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    // Always ask, so Google always returns a refresh token.
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${AUTH_URL}?${params}`;
}

class GoogleAuthError extends Error {}

// deno-lint-ignore no-explicit-any
async function tokenRequest(body: Record<string, string>): Promise<any> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.error === 'invalid_grant') throw new GoogleAuthError('Google access was removed or expired.');
    throw new Error(`Google token request failed: ${data.error_description || data.error || res.status}`);
  }
  return data;
}

function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  try {
    const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload + '='.repeat((4 - (payload.length % 4)) % 4))).email || null;
  } catch {
    return null;
  }
}

/** Exchanges the code from Google's redirect for tokens. */
export async function exchangeCode(code: string) {
  const data = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUrl() });
  const granted = String(data.scope || '').split(' ');
  return {
    refresh_token: data.refresh_token as string | undefined,
    access_token: data.access_token as string,
    access_token_expires_at: new Date(Date.now() + (data.expires_in - 60) * 1000).toISOString(),
    google_email: emailFromIdToken(data.id_token),
    has_calendar: granted.includes('https://www.googleapis.com/auth/calendar.events.readonly'),
  };
}

export async function revokeToken(token: string | null) {
  if (!token) return;
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {});
}

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function accessTokenFor(db: SupabaseClient, conn: Row): Promise<string> {
  if (conn.access_token && conn.access_token_expires_at && Date.parse(conn.access_token_expires_at) > Date.now()) {
    return conn.access_token;
  }
  if (!conn.refresh_token) throw new GoogleAuthError('Google Calendar needs to be connected again.');
  const data = await tokenRequest({ refresh_token: conn.refresh_token, grant_type: 'refresh_token' });
  const update = {
    access_token: data.access_token,
    access_token_expires_at: new Date(Date.now() + (data.expires_in - 60) * 1000).toISOString(),
  };
  await db.from('calendar_connections').update(update).eq('id', conn.id);
  Object.assign(conn, update);
  return data.access_token;
}

// deno-lint-ignore no-explicit-any
async function google(token: string, path: string, params: Record<string, string | string[]> = {}): Promise<any> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) for (const item of [v].flat()) qs.append(k, item);
  const res = await fetch(`${API}${path}?${qs}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new GoogleAuthError('Google Calendar needs to be connected again.');
  if (!res.ok) throw new Error(`Google Calendar ${path}: ${data.error?.message || res.status}`);
  return data;
}

// Your own calendars, plus subscribed ones that look like travel (a TripIt
// feed, "Travel"). Other people's calendars and holidays are left out: their
// trips aren't yours.
async function calendarsToRead(token: string): Promise<string[]> {
  try {
    const data = await google(token, '/users/me/calendarList', { minAccessRole: 'reader', maxResults: '250' });
    const ids = (data.items || [])
      .filter((c: Row) => !c.deleted && !c.hidden)
      .filter((c: Row) => !String(c.id).includes('#holiday') && !String(c.id).includes('#contacts'))
      .filter((c: Row) => c.primary || (c.accessRole === 'owner' && !String(c.id).endsWith('group.v.calendar.google.com'))
        || /trip|travel|flight|itinerar/i.test(`${c.summary || ''} ${c.summaryOverride || ''}`))
      .map((c: Row) => (c.primary ? 'primary' : c.id) as string);
    // 'primary' keeps your main calendar's trip keys the same if this list ever fails.
    return ids.length ? ids : ['primary'];
  } catch (err) {
    if (err instanceof GoogleAuthError) throw err;
    return ['primary'];
  }
}

async function listEvents(token: string, calendarId: string, timeMin: string, timeMax: string): Promise<Row[]> {
  const out: Row[] = [];
  let pageToken: string | undefined;
  do {
    const data = await google(token, `/calendars/${encodeURIComponent(calendarId)}/events`, {
      singleEvents: 'true',
      orderBy: 'startTime',
      timeMin,
      timeMax,
      maxResults: '2500',
      eventTypes: ['default', 'fromGmail'],
      fields: 'items(id,status,summary,location,start,end,eventType,attendees(self,responseStatus)),nextPageToken',
      ...(pageToken ? { pageToken } : {}),
    });
    for (const item of data.items || []) out.push({ ...item, id: `${calendarId}:${item.id}` });
    pageToken = data.nextPageToken;
  } while (pageToken && out.length < 20000);
  return out;
}

type Place = { city: string; state: string | null; state_code: string | null; country: string; country_code: string | null; lat: number; lng: number };

/** Free text ("Lisbon", a hotel address, an airport code) -> the city it's in. */
export async function geocodeCity(text: string, airport = false): Promise<Place | null> {
  const token = env('MAPBOX_ACCESS_TOKEN');
  const query = airport ? `${text} airport` : text;
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query.slice(0, 200))}.json`
    + `?access_token=${token}&limit=1&language=en${airport ? '&types=poi' : ''}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const feature = (await res.json()).features?.[0];
  if (!feature) return null;

  const types: string[] = feature.place_type || [];
  const context: Row[] = feature.context || [];
  const find = (prefix: string) => context.find((c) => String(c.id).startsWith(prefix));
  let city: string | null = null;
  if (types.includes('place') || types.includes('locality')) city = feature.text;
  else city = find('place.')?.text || find('locality.')?.text || (types.includes('district') ? feature.text : null) || find('district.')?.text || null;
  if (!city) return null; // a country or region alone isn't a trip we can place

  const region = types.includes('region') ? feature : find('region.');
  const country = types.includes('country') ? feature : find('country.');
  if (!country) return null;
  const regionCode = (region?.properties?.short_code || region?.short_code || '') as string;
  const countryCode = (country.properties?.short_code || country.short_code || '') as string;
  return {
    city,
    state: region?.text || null,
    state_code: regionCode ? regionCode.replace(/^[A-Z]{2}-/i, '').toUpperCase() : null,
    country: country.text,
    country_code: countryCode ? countryCode.toUpperCase() : null,
    lat: feature.center[1],
    lng: feature.center[0],
  };
}

/**
 * What one sync did with each trip it found, saved on the connection
 * (calendar_connections.last_summary) so you can see why a trip did or didn't
 * reach the journal. `titles` are the calendar event names; they stay in that
 * table, which only the service role and the owner's own status call read.
 */
export type TripOutcome =
  | 'added' | 'to_review' | 'updated' | 'unchanged' | 'kept_your_edit'
  | 'dismissed' | 'overlaps_your_trip' | 'at_home' | 'place_not_found';
export type TripReport = {
  titles: string[];
  city: string | null;
  country: string | null;
  start: string;
  end: string;
  outcome: TripOutcome;
  your_trip?: string; // overlaps_your_trip: the trip you logged for those dates
};
export type SyncSummary = {
  added: number; updated: number; removed: number; toReview: number; found: number;
  trips: TripReport[];
};
const MAX_REPORTED = 200;

/**
 * Reads the calendar of one connection and brings the user's calendar trips in
 * line with it. Trips you edited are left alone; trips you deleted stay
 * deleted; trips you added by hand win over the calendar.
 */
export async function syncConnection(db: SupabaseClient, conn: Row): Promise<SyncSummary> {
  try {
    const summary = await syncInner(db, conn);
    const syncedAt = new Date().toISOString();
    await db.from('calendar_connections')
      .update({ last_synced_at: syncedAt, last_error: null, status: 'active', last_summary: { ...summary, synced_at: syncedAt } })
      .eq('id', conn.id);
    return summary;
  } catch (err) {
    const message = (err as Error).message;
    await db.from('calendar_connections')
      .update({ last_error: message, status: err instanceof GoogleAuthError ? 'revoked' : 'error' })
      .eq('id', conn.id);
    throw err;
  }
}

async function syncInner(db: SupabaseClient, conn: Row): Promise<SyncSummary> {
  const { data: user } = await db.from('users').select('*').eq('id', conn.user_id).maybeSingle();
  if (!user || user.deleted || user.disabled) throw new Error('User not found');

  const token = await accessTokenFor(db, conn);
  const today = new Date().toISOString().slice(0, 10);
  const timeMin = `${addDays(today, -PAST_DAYS)}T00:00:00Z`;
  const timeMax = `${addDays(today, FUTURE_DAYS)}T00:00:00Z`;

  const events: Row[] = [];
  for (const calendarId of await calendarsToRead(token)) {
    events.push(...await listEvents(token, calendarId, timeMin, timeMax));
  }

  const signals = findSignals(events);
  const places = new Map<string, Place | null>();
  for (const s of signals) {
    if (!places.has(s.place)) places.set(s.place, await geocodeCity(s.place, s.airport).catch(() => null));
  }
  const trips = buildTrips(signals, places, user);

  const { data: mine } = await db.from('location_events').select('*').eq('created_by_id', user.id);
  const existing = (mine || []) as Row[];
  const fromCalendar = existing.filter((e) => e.source === 'google_calendar' && e.calendar_event_id);
  const byHand = existing.filter((e) => e.source !== 'google_calendar');
  const { data: dismissedRows } = await db.from('calendar_dismissals').select('calendar_event_id').eq('user_id', user.id);
  const dismissed = new Set((dismissedRows || []).map((r: Row) => r.calendar_event_id));

  const summary: SyncSummary = { added: 0, updated: 0, removed: 0, toReview: 0, found: trips.length, trips: [] };
  const report = (trip: Row, outcome: TripOutcome, extra: Partial<TripReport> = {}) => {
    summary.trips.push({
      titles: trip.titles || [],
      city: trip.place?.city ?? null,
      country: trip.place?.country ?? null,
      start: trip.start,
      end: trip.end,
      outcome,
      ...extra,
    });
  };

  // Events that look like travel but didn't become a trip: the place couldn't
  // be found on the map, or it's where you live.
  for (const s of signals) {
    const place = places.get(s.place);
    if (!place || !place.city || !place.country) {
      report({ titles: s.title ? [s.title] : [], place: { city: s.place, country: null }, start: s.start, end: s.end }, 'place_not_found');
    } else if (isHome(place, user)) {
      report({ titles: s.title ? [s.title] : [], place, start: s.start, end: s.end }, 'at_home');
    }
  }
  const matched = new Set<string>();
  const yesterday = addDays(today, -1);

  for (const trip of trips) {
    const fields = {
      city: trip.place.city,
      state: trip.place.state,
      state_code: trip.place.state_code,
      country: trip.place.country,
      country_code: trip.place.country_code,
      coordinates: { lat: trip.place.lat, lng: trip.place.lng },
      start_date: trip.start,
      end_date: trip.end,
    };
    const current = fromCalendar.find((e) => !matched.has(e.id) && trip.eventIds.includes(e.calendar_event_id));

    if (current) {
      matched.add(current.id);
      if (current.is_edited) { report(trip, 'kept_your_edit'); continue; } // you changed it: yours now
      const changed = Object.entries({ ...fields, calendar_event_id: trip.key })
        .some(([k, v]) => JSON.stringify(current[k] ?? null) !== JSON.stringify(v ?? null));
      if (!changed) { report(trip, 'unchanged'); continue; }
      const update: Row = { ...fields, calendar_event_id: trip.key };
      if (current.end_date !== trip.end) { update.reminder_sent = false; update.reminder_pre_sent = false; }
      const { error } = await db.from('location_events').update(update).eq('id', current.id);
      if (!error) { summary.updated++; report(trip, 'updated'); }
      continue;
    }

    if (trip.eventIds.some((id: string) => dismissed.has(id))) { report(trip, 'dismissed'); continue; }
    // A trip you added by hand for these dates wins.
    const yours = byHand.find((e) => overlaps(e, { start_date: trip.start, end_date: trip.end }));
    if (yours) {
      report(trip, 'overlaps_your_trip', {
        your_trip: `${[yours.city, yours.country].filter(Boolean).join(', ') || 'A trip'} (${yours.start_date} to ${yours.end_date || 'now'})`,
      });
      continue;
    }

    const upcoming = trip.end >= today;
    const review = !conn.auto_share && upcoming;
    const { error } = await db.from('location_events').insert({
      ...fields,
      source: 'google_calendar',
      calendar_event_id: trip.key,
      visibility: conn.auto_share ? 'public' : 'private',
      needs_review: review,
      // Arrival emails go out only on the first day (see checkDailyArrivals);
      // trips that started before yesterday are history, not news.
      notification_sent: trip.start < yesterday,
      proximity_notified: !upcoming,
      created_by: user.email,
      created_by_id: user.id,
    });
    if (!error) {
      summary.added++;
      if (review) summary.toReview++;
      report(trip, review ? 'to_review' : 'added');
    } else if (error.code !== '23505') {
      console.error('[googleCalendar] insert failed', error.message);
    }
  }

  // Upcoming calendar trips that are no longer in the calendar (cancelled,
  // moved to another city) go away, unless you edited them.
  const stale = fromCalendar.filter((e) => !matched.has(e.id) && !e.is_edited && e.start_date >= today);
  if (stale.length) {
    const { error } = await db.from('location_events').delete().in('id', stale.map((e) => e.id));
    if (!error) summary.removed = stale.length;
  }

  summary.trips.sort((a, b) => a.start.localeCompare(b.start));
  if (summary.trips.length > MAX_REPORTED) summary.trips = summary.trips.slice(-MAX_REPORTED);
  return summary;
}

export { GoogleAuthError };
