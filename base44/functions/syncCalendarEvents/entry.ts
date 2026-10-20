import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const CONNECTOR_ID = '6ad744bcfc261a4f7badd0d3';
const MAX_EVENTS = 300;
const MAX_PLACE_LOOKUPS = 20;
const PAST_DAYS = 90;
const FUTURE_DAYS = 365;

function dateOnly(value) {
  if (!value) return null;
  return String(value).slice(0, 10);
}

function previousDay(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Google all-day events use an exclusive end date; normalise everything to date-only ranges
function eventRange(event) {
  const allDay = Boolean(event.start && event.start.date);
  const start = dateOnly(event.start ? (event.start.date || event.start.dateTime) : null);
  let end = dateOnly(event.end ? (event.end.date || event.end.dateTime) : null);
  if (!start) return null;
  if (allDay && event.end && event.end.date) end = previousDay(end);
  if (!end || end < start) end = start;
  return { start, end };
}

// Resolve a free-text calendar location ("Lisbon, Portugal") into a structured place
async function resolvePlace(base44, query) {
  try {
    const response = await base44.functions.invoke('searchLocations', { query });
    const locations = response && response.data && response.data.locations;
    const match = Array.isArray(locations) ? locations.find((l) => l.city && l.country) : null;
    if (match) return match;
  } catch (error) {
    console.log('Place lookup failed for', query, error.message);
  }
  const parts = query.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return {
      city: parts[0],
      state: parts.length > 2 ? parts[1] : null,
      state_code: null,
      country: parts[parts.length - 1],
      country_code: null,
      lat: null,
      lng: null
    };
  }
  return null;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body.action === 'status' ? 'status' : 'sync';

    const existingStates = await base44.entities.SyncState.filter({
      user_id: user.id,
      provider: 'google_calendar'
    });
    const stateRecord = existingStates.length > 0 ? existingStates[0] : null;

    let accessToken = null;
    try {
      const connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
      accessToken = connection ? connection.accessToken : null;
    } catch (error) {
      accessToken = null;
    }

    if (!accessToken) {
      return Response.json({ connected: false, lastSyncedAt: stateRecord?.last_synced_at || null });
    }

    if (action === 'status') {
      return Response.json({
        connected: true,
        lastSyncedAt: stateRecord?.last_synced_at || null,
        lastResult: stateRecord?.last_result || null
      });
    }

    const headers = { Authorization: `Bearer ${accessToken}` };
    const baseUrl = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=100&singleEvents=true';
    const nowMs = Date.now();
    const windowParams = `&timeMin=${encodeURIComponent(new Date(nowMs - PAST_DAYS * 86400000).toISOString())}`
      + `&timeMax=${encodeURIComponent(new Date(nowMs + FUTURE_DAYS * 86400000).toISOString())}`
      + '&orderBy=startTime';

    const syncToken = stateRecord?.sync_token || null;
    let url = syncToken ? `${baseUrl}&syncToken=${encodeURIComponent(syncToken)}` : `${baseUrl}${windowParams}`;
    let response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });

    // Expired sync token: fall back to a fresh window sync
    if (response.status === 410 && syncToken) {
      url = `${baseUrl}${windowParams}`;
      response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    }

    if (!response.ok) {
      const detail = await response.text();
      console.error('Google Calendar API error', response.status, detail);
      return Response.json({ connected: true, error: 'Calendar API error' }, { status: 502 });
    }

    const events = [];
    let page = await response.json();
    let nextSyncToken = null;
    let drained = true;

    while (true) {
      if (Array.isArray(page.items)) events.push(...page.items);
      if (page.nextSyncToken) nextSyncToken = page.nextSyncToken;
      if (events.length >= MAX_EVENTS) {
        drained = false;
        break;
      }
      if (!page.nextPageToken) break;
      const nextResponse = await fetch(`${url}&pageToken=${encodeURIComponent(page.nextPageToken)}`, {
        headers,
        signal: AbortSignal.timeout(15000)
      });
      if (!nextResponse.ok) {
        drained = false;
        break;
      }
      page = await nextResponse.json();
    }

    const cancelledIds = events
      .filter((e) => e.status === 'cancelled' && e.id)
      .map((e) => e.id);
    const usable = events.filter((e) => e.status !== 'cancelled' && e.location && e.location.trim() && eventRange(e));

    const alreadySynced = await base44.entities.LocationEvent.filter({
      created_by: user.email,
      source: 'google_calendar'
    });
    const syncedEventIds = new Set(alreadySynced.map((e) => e.calendar_event_id).filter(Boolean));

    // Drop location entries whose calendar event was deleted
    let removed = 0;
    const toRemove = cancelledIds.filter((id) => syncedEventIds.has(id));
    if (toRemove.length > 0) {
      await base44.entities.LocationEvent.deleteMany({
        created_by: user.email,
        source: 'google_calendar',
        calendar_event_id: { $in: toRemove }
      });
      removed = toRemove.length;
      toRemove.forEach((id) => syncedEventIds.delete(id));
    }

    const newEvents = usable.filter((e) => !syncedEventIds.has(e.id));

    // Resolve each distinct place once, in small parallel batches
    const uniquePlaces = [...new Set(newEvents.map((e) => e.location.trim()))].slice(0, MAX_PLACE_LOOKUPS);
    const placeCache = new Map();
    for (let i = 0; i < uniquePlaces.length; i += 5) {
      const batch = uniquePlaces.slice(i, i + 5);
      const results = await Promise.allSettled(batch.map((query) => resolvePlace(base44, query)));
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) placeCache.set(batch[index], result.value);
      });
    }

    const records = [];
    for (const event of newEvents) {
      const place = placeCache.get(event.location.trim());
      if (!place) continue;
      const range = eventRange(event);
      records.push({
        city: place.city,
        state: place.state || undefined,
        state_code: place.state_code || undefined,
        country: place.country,
        country_code: place.country_code || undefined,
        coordinates: place.lat && place.lng ? { lat: place.lat, lng: place.lng } : undefined,
        is_precise: Boolean(place.lat && place.lng),
        start_date: range.start,
        end_date: range.end,
        description: event.summary || 'Synced from Google Calendar',
        visibility: 'private',
        source: 'google_calendar',
        calendar_event_id: event.id
      });
    }

    if (records.length > 0) {
      await base44.entities.LocationEvent.bulkCreate(records);
    }

    const syncedAt = new Date().toISOString();
    const lastResult = { scanned: events.length, created: records.length, removed };
    const statePayload = {
      user_id: user.id,
      provider: 'google_calendar',
      last_synced_at: syncedAt,
      last_result: lastResult
    };
    // Only store the token once every page was consumed
    if (drained && nextSyncToken) statePayload.sync_token = nextSyncToken;

    if (stateRecord) {
      await base44.entities.SyncState.update(stateRecord.id, statePayload);
    } else {
      await base44.entities.SyncState.create(statePayload);
    }

    return Response.json({ connected: true, ...lastResult, lastSyncedAt: syncedAt });
  } catch (error) {
    console.error('syncCalendarEvents error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}