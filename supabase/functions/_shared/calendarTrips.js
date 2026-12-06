// Finds trips in Google Calendar events. No I/O here, so it can be tested with
// plain node (scripts/test-calendar-trips.mjs); googleCalendar.ts fetches the
// events, geocodes the places and saves the trips.
//
// Step 1, findSignals(events): each event that says "I'll be somewhere" becomes
// a signal with the place written in it:
//   flight  "Flight to London (BA 286)" (Gmail), "TP 1234 SFO to LIS" (TripIt)
//   stay    "Stay at Hotel X" / Airbnb / hotel check-in, place = its address
//   trip    "Trip to Lisbon", "Vacation in Rome", or any all-day event of 2+
//           days with a location ("Lisbon, Portugal, December 2026" from TripIt)
// Everything else (meetings, dinners, calls) is ignored.
//
// Step 2, buildTrips(signals, places, home): with each place geocoded to a
// city, signals in the same city with touching dates become one trip, trips at
// home are dropped, and a flight's stay runs until your next flight.

const DAY = 86400000;

export function addDays(date, n) {
  return new Date(Date.parse(date + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
}

// The calendar date of an event boundary, in the event's own time zone:
// "2026-12-10T08:00:00+01:00" is Dec 10 wherever you read it.
function dateOf(boundary) {
  if (!boundary) return null;
  if (boundary.date) return boundary.date;
  if (boundary.dateTime) return boundary.dateTime.slice(0, 10);
  return null;
}

/** First and last day an event covers (all-day end dates are exclusive in Google). */
export function eventDays(event) {
  const start = dateOf(event.start);
  let end = dateOf(event.end) || start;
  if (event.end?.date && end > start) end = addDays(end, -1);
  if (!start) return null;
  return { start, end: end < start ? start : end };
}

function declined(event) {
  return (event.attendees || []).some((a) => a.self && a.responseStatus === 'declined');
}

function clean(text) {
  return String(text || '')
    .replace(/\s*\([^)]*\)\s*$/, '') // "(BA 286)"
    .replace(/[\s,.;:-]+$/, '')
    .trim();
}

const IATA = /^[A-Z]{3}$/;

// "Flight to London (BA 286)", "✈ Flight to Paris", "Flight: SFO → LIS",
// "TP 1234 SFO to LIS", "SFO to LIS", "Flight from SFO to Lisbon".
export function flightDestination(title) {
  const t = String(title || '').replace(/[✈️]/gu, ' ').replace(/\s+/g, ' ').trim();
  let m = t.match(/^flight\s+(?:from\s+.+?\s+)?to\s+(.+)$/i);
  if (m) return clean(m[1]);
  m = t.match(/^(?:flight:?\s+)?(?:[A-Z0-9]{2}\s?\d{1,4}\s+)?([A-Z]{3})\s*(?:to|->|→|–|-)\s*([A-Z]{3})\b/);
  if (m) return m[2];
  m = t.match(/^flight:?\s+.+?\s*(?:->|→)\s*(.+)$/i);
  if (m) return clean(m[1]);
  return null;
}

function stayTitle(title) {
  return /^(?:stay at|stay:|hotel\b|hotel:|check-?in\b|airbnb\b|reservation at)/i.test(String(title || '').trim());
}

// "Trip to Lisbon", "Vacation in Rome", "Visiting Berlin", "Lisbon trip".
export function tripDestination(title) {
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  let m = t.match(/^(?:trip|travel(?:ling|ing)?|vacation|holiday|visit(?:ing)?|weekend|work trip|business trip|offsite)\s+(?:to|in|at)\s+(.+)$/i);
  if (m) return clean(m[1]);
  m = t.match(/^(?:visit(?:ing)?)\s+(.+)$/i);
  if (m && m[1].split(' ').length <= 3) return clean(m[1]);
  m = t.match(/^(.{2,40}?)\s+(?:trip|vacation|holiday)$/i);
  if (m) return clean(m[1]);
  return null;
}

/**
 * Turns calendar events into signals: { kind, eventId, place, start, end }.
 * `place` is free text to geocode (an IATA code for some flights).
 */
export function findSignals(events) {
  const signals = [];
  for (const ev of events || []) {
    if (!ev || ev.status === 'cancelled' || declined(ev)) continue;
    if (ev.eventType && !['default', 'fromGmail'].includes(ev.eventType)) continue;
    const days = eventDays(ev);
    if (!days) continue;
    const title = ev.summary || '';
    const location = String(ev.location || '').trim();

    const dest = flightDestination(title);
    if (dest) {
      signals.push({ kind: 'flight', eventId: ev.id, title, place: dest, airport: IATA.test(dest), start: days.start, end: days.start });
      continue;
    }

    if (stayTitle(title) && location) {
      signals.push({ kind: 'stay', eventId: ev.id, title, place: location, start: days.start, end: days.end });
      continue;
    }

    const trip = tripDestination(title);
    if (trip) {
      signals.push({ kind: 'trip', eventId: ev.id, title, place: location || trip, start: days.start, end: days.end });
      continue;
    }

    // Any all-day event of two days or more with a place in it.
    if (ev.start?.date && location && daysBetween(days.start, days.end) >= 1) {
      signals.push({ kind: 'trip', eventId: ev.id, title, place: location, start: days.start, end: days.end });
    }
  }
  return signals;
}

function placeKey(p) {
  return `${String(p.city || '').toLowerCase()}|${String(p.country_code || '').toUpperCase()}`;
}

function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Is this place your home (same city, or within 40 km of your home base)? */
export function isHome(place, home) {
  if (!home || !place) return false;
  if (home.home_city && place.city
      && home.home_city.toLowerCase() === place.city.toLowerCase()
      && (!home.home_country_code || !place.country_code
          || home.home_country_code.toUpperCase() === place.country_code.toUpperCase())) {
    return true;
  }
  if (home.home_lat != null && home.home_lng != null && place.lat != null && place.lng != null) {
    return distanceKm({ lat: home.home_lat, lng: home.home_lng }, place) < 40;
  }
  return false;
}

/**
 * signals: from findSignals. places: Map(place text -> geocoded place
 * { city, state, state_code, country, country_code, lat, lng } or null).
 * home: the user row (home_city, home_country_code, home_lat, home_lng).
 * Returns trips { place, start, end, key, eventIds, titles } sorted by start, without
 * overlaps (a later trip cuts the one before it short).
 */
export function buildTrips(signals, places, home, { maxFlightStayDays = 60 } = {}) {
  const located = signals
    .map((s) => ({ ...s, geo: places.get(s.place) || null }))
    .filter((s) => s.geo && s.geo.city && s.geo.country);

  // A flight's stay lasts until your next flight (to anywhere).
  const flights = located.filter((s) => s.kind === 'flight').sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < flights.length; i++) {
    const next = flights.slice(i + 1).find((f) => f.start > flights[i].start);
    if (next && daysBetween(flights[i].start, next.start) <= maxFlightStayDays) flights[i].end = next.start;
  }

  // Stays at home are dropped; so is a flight home.
  const away = located.filter((s) => !isHome(s.geo, home));

  // Same city with touching or overlapping dates -> one trip.
  away.sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || String(a.eventId).localeCompare(String(b.eventId)));
  const merged = [];
  for (const s of away) {
    const same = merged.find((t) => placeKey(t.place) === placeKey(s.geo) && s.start <= addDays(t.end, 1) && s.end >= addDays(t.start, -1));
    if (same) {
      if (s.start < same.start) same.start = s.start;
      if (s.end > same.end) same.end = s.end;
      same.eventIds.push(s.eventId);
      if (s.title && !same.titles.includes(s.title)) same.titles.push(s.title);
      // A hotel's or trip's exact address beats a flight's city centre.
      if (same.kind === 'flight' && s.kind !== 'flight') { same.place = s.geo; same.kind = s.kind; }
    } else {
      merged.push({ place: s.geo, kind: s.kind, start: s.start, end: s.end, key: s.eventId, eventIds: [s.eventId], titles: s.title ? [s.title] : [] });
    }
  }

  // No overlaps between different places: the later trip wins from its first day
  // (arriving in Porto on the 14th ends Lisbon on the 14th).
  merged.sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end));
  const out = [];
  for (const t of merged) {
    const prev = out[out.length - 1];
    if (prev && t.start < prev.end) {
      if (t.start <= prev.start) {
        // Same first day: keep the longer one.
        if (daysBetween(t.start, t.end) > daysBetween(prev.start, prev.end)) out[out.length - 1] = t;
        continue;
      }
      prev.end = t.start;
    }
    out.push(t);
  }
  return out.map(({ place, start, end, key, eventIds, titles }) => ({ place, start, end, key, eventIds, titles }));
}

/** Do two date ranges overlap, allowing same-day hand-overs (as the journal does)? */
export function overlaps(a, b) {
  const aEnd = a.end_date || '2099-12-31';
  const bEnd = b.end_date || '2099-12-31';
  return a.start_date < bEnd && b.start_date < aEnd;
}
