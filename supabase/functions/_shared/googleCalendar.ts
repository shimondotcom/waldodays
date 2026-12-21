// Google Calendar: OAuth, reading events and saving the trips found in them
// (detection itself is in calendarTrips.js). Used by googleCalendarConnect,
// googleCalendar and syncGoogleCalendars.
//
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, MAPBOX_ACCESS_TOKEN.
// Optional: GOOGLE_CALENDAR_REDIRECT_URL (default <SITE_URL>/google/callback).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { SITE_URL } from './email.js';
import { accountOf, addDays, buildTrips, findSignals, isHome, learnHints, prefixOf, proposedDays } from './calendarTrips.js';
import { normalizePlaceCountry } from './placeCountry.js';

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

// Signing in to Waldo with Google asks only for who you are. Signing up can
// also ask for the calendar in the same step (CALENDAR_SIGN_IN_SCOPES).
export const SIGN_IN_SCOPES = ['openid', 'email', 'profile'];
export const CALENDAR_SIGN_IN_SCOPES = [...SCOPES, 'profile'];

// `once`: a one-off grant (contacts import, sign-in without the calendar). No
// refresh token, and the grant isn't merged with the calendar one.
// `loginHint`: preselect that Google account in the chooser.
export function authorizationUrl(state: string, scopes: string[] = SCOPES, once = false, loginHint?: string): string {
  const params = new URLSearchParams({
    client_id: env('GOOGLE_CLIENT_ID'),
    redirect_uri: redirectUrl(),
    response_type: 'code',
    scope: scopes.join(' '),
    access_type: once ? 'online' : 'offline',
    // Always ask, so Google always returns a refresh token; let people with
    // several Google accounts pick the right one.
    prompt: once ? 'select_account' : 'consent select_account',
    include_granted_scopes: once ? 'false' : 'true',
    state,
  });
  if (loginHint) params.set('login_hint', loginHint);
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

// The id_token comes straight from Google's token endpoint over TLS, so its
// claims can be read without checking the signature.
// deno-lint-ignore no-explicit-any
function idTokenClaims(idToken?: string): Record<string, any> {
  if (!idToken) return {};
  try {
    const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload + '='.repeat((4 - (payload.length % 4)) % 4))) || {};
  } catch {
    return {};
  }
}

/** Exchanges the code from Google's redirect for tokens. */
export async function exchangeCode(code: string) {
  const data = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUrl() });
  const granted = String(data.scope || '').split(' ');
  const claims = idTokenClaims(data.id_token);
  return {
    refresh_token: data.refresh_token as string | undefined,
    access_token: data.access_token as string,
    access_token_expires_at: new Date(Date.now() + (data.expires_in - 60) * 1000).toISOString(),
    google_email: (claims.email as string | undefined) || null,
    email_verified: claims.email_verified === true || claims.email_verified === 'true',
    name: (claims.name as string | undefined) || null,
    picture: (claims.picture as string | undefined) || null,
    granted,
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

async function listEvents(token: string, calendarId: string, timeMin: string, timeMax: string, prefix = ''): Promise<Row[]> {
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
      fields: 'items(id,status,summary,location,start,end,eventType,recurringEventId,hangoutLink,attendees(self,responseStatus)),nextPageToken',
      ...(pageToken ? { pageToken } : {}),
    });
    for (const item of data.items || []) {
      out.push({
        ...item,
        id: `${prefix}${calendarId}:${item.id}`,
        ...(item.recurringEventId ? { recurringEventId: `${prefix}${calendarId}:${item.recurringEventId}` } : {}),
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken && out.length < 20000);
  return out;
}

type Place = {
  city: string; state: string | null; state_code: string | null; country: string; country_code: string | null;
  lat: number; lng: number; relevance?: number;
};

const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

/**
 * Free text ("Lisbon", a hotel address, an airport code) -> the city it's in.
 * near: [lng, lat] to prefer places close to home ("Azrieli" is in Tel Aviv).
 */
export async function geocodeCity(text: string, airport = false, near: [number, number] | null = null): Promise<Place | null> {
  const token = env('MAPBOX_ACCESS_TOKEN');
  const query = airport ? `${text} airport` : text;
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query.slice(0, 200))}.json`
    + `?access_token=${token}&limit=1&language=en${airport ? '&types=poi' : ''}`
    + (near && !airport ? `&proximity=${near[0]},${near[1]}` : '');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Mapbox ${res.status}`);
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
  return withCountryFix({
    city,
    state: region?.text || null,
    state_code: regionCode ? regionCode.replace(/^[A-Z]{2}-/i, '').toUpperCase() : null,
    country: country.text,
    country_code: countryCode ? countryCode.toUpperCase() : null,
    // Only the city is kept: an address's exact point is rounded to ~1 km.
    lat: round(feature.center[1]),
    lng: round(feature.center[0]),
    relevance: typeof feature.relevance === 'number' ? feature.relevance : 1,
  });
}

/** West Bank places count as Israel (see placeCountry.js); state codes stay without the country prefix. */
function withCountryFix(place: Place): Place {
  const out = normalizePlaceCountry(place);
  return out.state_code ? { ...out, state_code: out.state_code.replace(/^[A-Z]{2}-/i, '') } : out;
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// New places looked up per sync; the rest wait for the next one (every 2 hours).
const MAX_NEW_LOOKUPS = 400;
// A place Mapbox couldn't find is tried again after this long.
const RETRY_MISSES_MS = 30 * 86400000;
// A meeting's location has to be a clear match ("Conference room B" can match
// a street somewhere); flights, hotels and trips name the place on purpose.
const MEETING_MIN_RELEVANCE = 0.8;

/** Geocodes every signal's place, through geocode_cache. */
async function locate(db: SupabaseClient, signals: Row[], user: Row) {
  const near: [number, number] | null = user.home_lat != null && user.home_lng != null
    ? [round(user.home_lng, 1), round(user.home_lat, 1)] : null;
  const queries = new Map<string, { text: string; airport: boolean; hash: string }>();
  for (const s of signals) {
    const id = `${s.airport ? 'airport' : 'place'}|${s.place}`;
    if (queries.has(id)) continue;
    const nearKey = s.airport || !near ? '' : near.join(',');
    const hash = await sha256(`v1|${s.airport ? 'a' : 'q'}|${nearKey}|${String(s.place).trim().toLowerCase()}`);
    queries.set(id, { text: s.place, airport: !!s.airport, hash });
  }

  const cached = new Map<string, Row>();
  const hashes = [...queries.values()].map((q) => q.hash);
  for (let i = 0; i < hashes.length; i += 200) {
    const { data } = await db.from('geocode_cache').select('query_hash, place, created_date').in('query_hash', hashes.slice(i, i + 200));
    for (const row of data || []) cached.set(row.query_hash, row);
  }

  const found = new Map<string, Place | null>();
  const todo: { id: string; text: string; airport: boolean; hash: string }[] = [];
  for (const [id, q] of queries) {
    const hit = cached.get(q.hash);
    if (hit && (hit.place || Date.now() - Date.parse(hit.created_date) < RETRY_MISSES_MS)) found.set(id, hit.place ? withCountryFix(hit.place) : null);
    else todo.push({ id, ...q });
  }

  const batch = todo.slice(0, MAX_NEW_LOOKUPS);
  const fresh: Row[] = [];
  for (let i = 0; i < batch.length; i += 8) {
    await Promise.all(batch.slice(i, i + 8).map(async (q) => {
      try {
        const place = await geocodeCity(q.text, q.airport, near);
        found.set(q.id, place);
        fresh.push({ query_hash: q.hash, place, created_date: new Date().toISOString() });
      } catch {
        // Mapbox hiccup: try again next sync.
      }
    }));
  }
  // Two spellings of one place ("Tel Aviv", "tel aviv") share a hash; one row each.
  const rows = [...new Map(fresh.map((r) => [r.query_hash, r])).values()];
  if (rows.length) {
    const { error } = await db.from('geocode_cache').upsert(rows, { onConflict: 'query_hash' });
    if (error) console.error('[googleCalendar] geocode cache save failed', error.message);
  }

  // buildTrips looks places up by text; a meeting needs a clear match to put
  // you somewhere. A vague one is kept, marked weak: it can only say you
  // stayed in the city you were already in (see carryOn in calendarTrips.js).
  const places = new Map<string, (Place & { weak?: boolean }) | null>();
  for (const s of signals) {
    const p = found.get(`${s.airport ? 'airport' : 'place'}|${s.place}`) || null;
    const ok = p && (s.kind !== 'meeting' || (p.relevance ?? 1) >= MEETING_MIN_RELEVANCE);
    if (s.kind === 'meeting') places.set(`meeting|${s.place}`, ok ? p : p ? { ...p, weak: true } : null);
    else if (!places.has(s.place) || ok) places.set(s.place, ok ? p : places.get(s.place) || null);
  }
  return { places, pending: todo.length - batch.length };
}

// Counts only (never event titles), kept on the connection so the Journal
// page and support can see why a sync added what it did.
export type SyncSummary = {
  added: number; updated: number; removed: number; toReview: number; found: number;
  calendars?: number; events?: number; signals?: number; unplaced?: number; atHome?: number;
  alreadyInJournal?: number; dismissed?: number; edited?: number; upcoming?: number;
  meetings?: number; quiet?: number; pending?: number;
  extended?: number; unextended?: number; hints?: number;
  // In-person events ahead, shown as proposed days (see proposedDays).
  proposed?: Row[];
  // How many stays for each reason (flight, hotel, day visit, home...).
  why?: Record<string, number>;
};

/** Syncs the person this connection belongs to (all their accounts). */
export function syncConnection(db: SupabaseClient, conn: Row): Promise<SyncSummary> {
  return syncUser(db, conn.user_id);
}

/**
 * Reads every Google account a person connected and brings their calendar
 * trips in line with all of them together (a trip can be a flight in one
 * calendar and the hotel in another). Trips you edited are left alone; trips
 * you deleted stay deleted; trips you added by hand win over the calendar.
 * An account that can't be read keeps its trips as they are, and the others
 * sync on without it. Throws only when no account could be read.
 */
export async function syncUser(db: SupabaseClient, userId: string): Promise<SyncSummary> {
  const { data: user } = await db.from('users').select('*').eq('id', userId).maybeSingle();
  if (!user || user.deleted || user.disabled) throw new Error('User not found');
  const { data: rows } = await db.from('calendar_connections').select('*').eq('user_id', userId).order('created_date');
  const conns = (rows || []) as Row[];
  if (!conns.length) throw new Error('Google Calendar isn\'t connected.');

  const today = new Date().toISOString().slice(0, 10);
  const timeMin = `${addDays(today, -PAST_DAYS)}T00:00:00Z`;
  const timeMax = `${addDays(today, FUTURE_DAYS)}T00:00:00Z`;
  const events: Row[] = [];
  const read: Row[] = [];
  let calendars = 0;
  let lastError: Error | null = null;
  for (const conn of conns.filter((c) => c.status !== 'revoked')) {
    try {
      const token = await accessTokenFor(db, conn);
      const mine: Row[] = [];
      const calendarIds = await calendarsToRead(token);
      for (const calendarId of calendarIds) mine.push(...await listEvents(token, calendarId, timeMin, timeMax, prefixOf(conn)));
      events.push(...mine);
      calendars += calendarIds.length;
      read.push(conn);
    } catch (err) {
      lastError = err as Error;
      await db.from('calendar_connections')
        .update({ last_error: lastError.message, status: err instanceof GoogleAuthError ? 'revoked' : 'error' })
        .eq('id', conn.id);
    }
  }
  if (!read.length) throw lastError || new GoogleAuthError('Google Calendar needs to be connected again.');

  const summary = await syncInner(db, user, conns, read, events, calendars, today);
  await db.from('calendar_connections')
    .update({ last_synced_at: new Date().toISOString(), last_error: null, status: 'active', last_summary: summary })
    .in('id', read.map((c) => c.id));
  return summary;
}

async function syncInner(
  db: SupabaseClient, user: Row, conns: Row[], read: Row[], events: Row[], calendars: number, today: string,
): Promise<SyncSummary> {
  // One sharing choice per person (set for all their accounts together).
  const autoShare = conns[0].auto_share !== false;
  // A calendar trip whose account wasn't read this time (or was disconnected)
  // stays as it is: nothing here says it was cancelled.
  const readIds = new Set(read.map((c) => c.id));
  const unread = (e: Row) => {
    const owner = accountOf(String(e.calendar_event_id), conns);
    return owner !== 'everyone' && (!owner || !readIds.has(owner.id));
  };

  // Meetings are looked up under their own key so a vague match is dropped
  // for them without affecting a trip to the same place.
  const signals = findSignals(events).map((sig: Row) => (sig.kind === 'meeting' ? { ...sig, place: `meeting|${sig.place}`, text: sig.place } : sig));
  const { places, pending } = await locate(db, signals.map((sig: Row) => ({ ...sig, place: sig.text ?? sig.place })), user);
  const placed = signals.filter((sig: Row) => places.get(sig.place) && !places.get(sig.place)?.weak);

  const { data: mine } = await db.from('location_events').select('*').eq('created_by_id', user.id);
  const existing = (mine || []) as Row[];
  const fromCalendar = existing.filter((e) => e.source === 'google_calendar' && e.calendar_event_id && !unread(e));
  const kept = existing.filter((e) => e.source === 'google_calendar' && e.calendar_event_id && unread(e));
  const byHand = existing.filter((e) => e.source !== 'google_calendar');
  // Days you logged or edited yourself are yours: the calendar fills around them.
  // A trip of yours the calendar extended counts only up to your own end date,
  // so the calendar trip that extended it is found again (and can be undone).
  const ownEnd = (e: Row) => e.calendar_extension?.from ?? e.end_date;
  const blocked = [...byHand.map((e) => ({ ...e, end_date: ownEnd(e) })), ...fromCalendar.filter((e) => e.is_edited), ...kept];
  // Your past teaches where your vague events happen (a weekly run, "Avramis").
  const hints = learnHints(events, existing, today);
  const trips = buildTrips(signals, places, user, { blocked, today, hints });
  // In-person events ahead (a wedding at an address): shown as proposed days, never stays.
  const proposed = proposedDays(signals, places, user, trips, { today, blocked });
  const { data: dismissedRows } = await db.from('calendar_dismissals').select('calendar_event_id').eq('user_id', user.id);
  const dismissed = new Set((dismissedRows || []).map((r: Row) => r.calendar_event_id));

  const summary: SyncSummary = {
    added: 0, updated: 0, removed: 0, toReview: 0, found: trips.length,
    calendars,
    events: events.length,
    signals: signals.length,
    unplaced: signals.length - placed.length,
    atHome: placed.filter((sig: Row) => isHome(places.get(sig.place), user)).length,
    alreadyInJournal: 0, dismissed: 0, edited: 0,
    upcoming: trips.filter((t: Row) => t.end >= today).length,
    meetings: placed.filter((sig: Row) => sig.kind === 'meeting').length,
    quiet: trips.filter((t: Row) => t.quiet).length,
    why: trips.reduce((acc: Record<string, number>, t: Row) => ({ ...acc, [t.why]: (acc[t.why] || 0) + 1 }), {}),
    pending,
    hints: hints.length,
    proposed,
  };
  const matched = new Set<string>();
  const extended = new Set<string>();
  const yesterday = addDays(today, -1);
  const sameCity = (e: Row, p: Row) => String(e.city || '').toLowerCase() === String(p.city || '').toLowerCase()
    && (e.country_code && p.country_code
      ? String(e.country_code).toUpperCase() === String(p.country_code).toUpperCase()
      : String(e.country || '').toLowerCase() === String(p.country || '').toLowerCase());
  // A trip you edited keeps its calendar id; a new stay from the same event gets its own.
  const taken = new Set(fromCalendar.filter((e) => e.is_edited).map((e) => e.calendar_event_id));
  for (const trip of trips) if (taken.has(trip.key)) trip.key = `${trip.key}@${trip.start}`;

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
    const ids = [trip.key, ...trip.eventIds];

    // Carries on where a trip of yours in the same city ends (on its last day
    // or the next): extend yours instead of adding a second row.
    const yours = byHand.find((e) => !extended.has(e.id) && e.start_date && e.end_date
      && sameCity(e, trip.place) && e.start_date <= trip.start && trip.start <= addDays(ownEnd(e), 1)
      && trip.end > ownEnd(e));
    if (yours) {
      extended.add(yours.id);
      const ext = yours.calendar_extension;
      // You changed the end date after the calendar set it: it's yours now.
      if (ext && yours.end_date !== ext.to) continue;
      // assumedHome: you're home until something says otherwise (no reminders).
      const home = !!trip.assumedHome;
      if (yours.end_date !== trip.end || ext?.key !== trip.key || !!ext?.home !== home) {
        const extension = { key: trip.key, from: ownEnd(yours), to: trip.end, ...(home ? { home: true } : {}) };
        const { error } = await db.from('location_events')
          .update({ end_date: trip.end, calendar_extension: extension })
          .eq('id', yours.id);
        if (!error) summary.extended = (summary.extended || 0) + 1;
        else console.error('[googleCalendar] extend failed', error.message);
      }
      continue; // a calendar row for this trip, if any, is no longer needed (removed below)
    }

    const current = fromCalendar.find((e) => !matched.has(e.id) && !e.is_edited
      && (ids.includes(e.calendar_event_id) || ids.includes(String(e.calendar_event_id).replace(/@\d{4}-\d{2}-\d{2}$/, ''))));

    if (current) {
      matched.add(current.id);
      const changed = Object.entries({ ...fields, calendar_event_id: trip.key })
        .some(([k, v]) => JSON.stringify(current[k] ?? null) !== JSON.stringify(v ?? null));
      if (!changed) continue;
      const update: Row = { ...fields, calendar_event_id: trip.key };
      // A new end ahead of you gets its reminders again; an end that only
      // moved in the past (an evening now ending the next day) doesn't, so
      // nobody is asked twice about a stay that's over.
      if (current.end_date !== trip.end && trip.end >= today) { update.reminder_sent = false; update.reminder_pre_sent = false; update.reminder_followup_sent = false; }
      const { error } = await db.from('location_events').update(update).eq('id', current.id);
      if (!error) summary.updated++;
      else console.error('[googleCalendar] update failed', error.message);
      continue;
    }

    if (ids.some((id: string) => dismissed.has(id))) { summary.dismissed!++; continue; }

    const upcoming = trip.end >= today;
    // Quiet stays (home, a day of meetings elsewhere in your country) count
    // your days but are never emailed and never wait for review.
    const review = !autoShare && upcoming && !trip.quiet;
    const { error } = await db.from('location_events').insert({
      ...fields,
      source: 'google_calendar',
      calendar_event_id: trip.key,
      // 'connections': your People hear on the day you arrive; 'private' waits
      // for you to tap "Tell People". No trip is ever public.
      visibility: autoShare ? 'connections' : 'private',
      needs_review: review,
      // Arrival emails go out only on the first day (see checkDailyArrivals);
      // trips that started before yesterday are history, not news.
      notification_sent: trip.quiet || trip.start < yesterday,
      proximity_notified: trip.quiet || !upcoming,
      created_by: user.email,
      created_by_id: user.id,
    });
    if (!error) {
      summary.added++;
      if (review) summary.toReview++;
    } else if (error.code !== '23505') {
      console.error('[googleCalendar] insert failed', error.message);
    }
  }

  // Calendar trips the calendar no longer supports (cancelled, moved to
  // another city) go away, unless you edited them. Older ones than the window
  // we read stay as they are.
  const windowStart = addDays(today, -PAST_DAYS);
  const stale = fromCalendar.filter((e) => !matched.has(e.id) && !e.is_edited && e.start_date >= windowStart);
  summary.edited = fromCalendar.filter((e) => e.is_edited).length;
  if (stale.length) {
    const { error } = await db.from('location_events').delete().in('id', stale.map((e) => e.id));
    if (!error) summary.removed = stale.length;
  }

  // Trips of yours the calendar extended, when that calendar trip is gone:
  // back to your own end date (unless you changed it since).
  for (const e of byHand.filter((r) => r.calendar_extension && !extended.has(r.id))) {
    const ext = e.calendar_extension;
    const update: Row = e.end_date === ext.to ? { end_date: ext.from, calendar_extension: null } : { calendar_extension: null };
    const { error } = await db.from('location_events').update(update).eq('id', e.id);
    if (!error && update.end_date) summary.unextended = (summary.unextended || 0) + 1;
  }

  return summary;
}

export { GoogleAuthError };
