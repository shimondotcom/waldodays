// Finds where you were, day by day, from Google Calendar events. No I/O here,
// so it can be tested with plain node (scripts/test-calendar-trips.mjs);
// googleCalendar.ts fetches the events, geocodes the places and saves the trips.
//
// Step 1, findSignals(events): each event that says "I'll be somewhere" becomes
// a signal with the place written in it:
//   flight   "Flight to London (BA 286)" (Gmail), "TP 1234 SFO to LIS" (TripIt)
//   stay     "Stay at Hotel X" / Airbnb / hotel check-in, place = its address
//   trip     "Trip to Lisbon", "Vacation in Rome", or any all-day event of 2+
//            days with a location ("Lisbon, Portugal, December 2026" from TripIt)
//   meeting  any other event you're going to that has a real address (not a
//            Zoom link, a phone number or "Room 4"): a meeting in Haifa puts
//            you in Haifa that day. It only counts once geocoded if the
//            address is exact (see exactAddress): "Sarona" or "Avrami's" alone
//            never places you.
//
// Step 2, buildTrips(signals, places, home): with each place geocoded to a
// city, every day goes to the strongest signal for it. Flights, hotels and
// trips beat meetings; meetings beat "still there since my last flight"; on a
// tie the later one wins (the evening meeting is where you sleep). Days in the
// same city become one stay, across gaps of up to two empty days (a week at
// home). Your own past teaches the rest (learnHints): a weekly event with no
// place, or a place that isn't on a map, that always fell on days you were in
// one city is there again next time. A stay whose last day ends with an evening there ends the next day
// (you slept there), unless it was a day visit at home. Something in the city you're already in a few days on (even a
// meeting too vague to place you on its own) means you stayed until then.
// Days you logged yourself are never touched.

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

// Invited but never answered: no sign you're going.
function unanswered(event) {
  return (event.attendees || []).some((a) => a.self && a.responseStatus === 'needsAction');
}

const VIRTUAL = /(zoom|meet\.google|google meet|teams|webex|whereby|gotomeeting|bluejeans|chime\.aws|skype|hangout|slack|discord|facetime|whatsapp|https?:|www\.|\.com\b|\bonline\b|\bvirtual\b|\bphone\b|\bcall\b|\btbd\b|\btba\b|\bremote\b|\bdial\b)/i;
const ROOM = /^(?:(?:conference|meeting|board|huddle|focus)\s*room|room|office|my office|our office|hq|home|my place|here|lobby|kitchen|reception|\d+(?:st|nd|rd|th)?\s+floor|floor)\b/i;

/** Is this event location somewhere on a map (not a video link, a phone number or a room)? */
export function physicalLocation(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length < 3 || t.length > 300) return null;
  if ((t.match(/\p{L}/gu) || []).length < 3) return null; // "+972 50 123 4567"
  if (VIRTUAL.test(t) || ROOM.test(t)) return null;
  return t;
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
      signals.push({ kind: 'flight', eventId: ev.id, place: dest, airport: IATA.test(dest), start: days.start, end: days.start });
      continue;
    }

    if (stayTitle(title) && location) {
      signals.push({ kind: 'stay', eventId: ev.id, place: location, start: days.start, end: days.end });
      continue;
    }

    const trip = tripDestination(title);
    if (trip) {
      signals.push({ kind: 'trip', eventId: ev.id, place: physicalLocation(location) || trip, start: days.start, end: days.end });
      continue;
    }

    const where = physicalLocation(location);
    if (!where) continue;

    // Any event of three days or more with a place in it (two or more if
    // all-day): a conference, a festival, a TripIt trip.
    const span = daysBetween(days.start, days.end);
    if ((ev.start?.date && span >= 1) || span >= 2) {
      signals.push({ kind: 'trip', eventId: ev.id, place: where, start: days.start, end: days.end });
      continue;
    }

    // A meeting, dinner or one-day event at an address: you're there that day.
    if (unanswered(ev)) continue;
    const time = ev.start?.dateTime ? ev.start.dateTime.slice(11, 16) : '12:00';
    signals.push({ kind: 'meeting', eventId: ev.id, place: where, start: days.start, end: days.start, time });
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

// Flights, hotels and trips you put in the calendar beat a meeting's address;
// a meeting beats "still there since my last flight".
const PRIORITY = { flight: 3, stay: 3, trip: 3, meeting: 2 };
// Whose place names the stay: a hotel's address beats a flight's city centre.
const NAMES = { stay: 4, trip: 3, meeting: 2, flight: 1 };

function homePlace(home) {
  if (!home?.home_city || !home?.home_country_code) return null;
  return {
    city: home.home_city,
    state: home.home_state || null,
    state_code: null,
    country: home.home_country || home.home_country_code,
    country_code: String(home.home_country_code).toUpperCase(),
    lat: home.home_lat ?? null,
    lng: home.home_lng ?? null,
  };
}

// What gets shared: only places you sleep. Why a stay was (or wasn't) shared:
//   flight / hotel / trip       a flight there, a hotel there, or a trip event of 2+ days
//   nights abroad               meetings abroad on more than one day (no commuting home)
//   evening and next morning    in your own country: your last event of a day and
//                               your first event of the next one are both there
//   day visit                   none of the above: logged for your day counts, not shared
//   home                        your home city: logged, never shared
const SHARED = new Set(['flight', 'hotel', 'trip', 'nights abroad', 'evening and next morning']);
const EVENING = '17:00';
const MORNING = '11:00';

function nightReason(run, sigs, domestic, dayEvents) {
  if (sigs.some((s) => s.kind === 'stay')) return 'hotel';
  if (sigs.some((s) => s.kind === 'flight')) return 'flight';
  if (sigs.some((s) => s.kind === 'trip' && s.end > s.start)) return 'trip';
  if (!domestic && run.last > run.first) return 'nights abroad';
  for (let d = run.first; d < run.last; d = addDays(d, 1)) {
    const tonight = dayEvents.get(d) || [];
    const tomorrow = dayEvents.get(addDays(d, 1)) || [];
    const last = tonight[tonight.length - 1];
    const first = tomorrow[0];
    if (last && first && last.key === run.key && first.key === run.key && last.time >= EVENING && first.time < MORNING) {
      return 'evening and next morning';
    }
  }
  return 'day visit';
}

function countryOf(geo) {
  return String(geo?.country_code || '').toUpperCase();
}

const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A full address: something before the city it was matched to ("Avenida da Liberdade, Lisbon"), not a bare name ("Sarona"). */
function streetAndCity(text, geo) {
  const parts = text.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
  const city = String(geo?.city || '').toLowerCase();
  if (parts.length < 2 || !city) return false;
  // "Tel Aviv" for Tel Aviv-Yafo; a postcode in front ("1100-348 Lisboa").
  const sameCity = (p) => {
    const name = p.replace(/^[\d-]{4,8}\s+/, '');
    return name === city || city.startsWith(`${name}-`) || city.startsWith(`${name} `);
  };
  return parts.slice(1).some(sameCity);
}

/**
 * Is a meeting's location an exact place we can trust: a full address (a
 * street or venue and then its city or country, or a street number, the way
 * Google Maps fills it in: "Sarona Market, Aluf Kalman Magen St 3, Tel
 * Aviv-Yafo, Israel")? A bare name ("Sarona", "Sarona Market", "Avrami's")
 * could be anywhere, so it never places you.
 */
export function exactAddress(text, geo) {
  const t = String(text || '');
  const parts = t.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return false;
  if (streetAndCity(t, geo) || namesCountry(t, geo)) return true;
  return parts.some((p) => /\p{L}/u.test(p) && /\d/.test(p)); // "רוטשילד 22, תל אביב"
}

/** Does the address text name the country it was matched to ("…, Lisboa, Portugal", "…, NY, USA")? */
function namesCountry(text, geo) {
  const names = [geo?.country, geo?.country_code];
  if (countryOf(geo) === 'US') names.push('USA', 'United States');
  if (countryOf(geo) === 'GB') names.push('UK', 'United Kingdom', 'England', 'Scotland', 'Wales');
  return names.filter(Boolean).some((n) => new RegExp(`(^|[\\s,])${escapeRe(String(n))}($|[\\s,.])`, 'i').test(text));
}

/** The days a journal row covers, leaving its last day to the next stop (same-day hand-over). */
function journalDays(row, today) {
  const start = row.start_date;
  if (!start) return [];
  let last = row.end_date ? (row.end_date > start ? addDays(row.end_date, -1) : start) : (today && today > start ? today : start);
  if (daysBetween(start, last) > 3 * 366) last = addDays(start, 3 * 366);
  const out = [];
  for (let d = start; d <= last; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Learns where your vague events happen from your own past. A repeating event
 * with no place in it (every week's "Run with Dana"), or a place that isn't
 * on a map ("Avramis"), whose past times all fell on days your journal has
 * you in one city (at least two days, never anywhere else) is in that city
 * the next time too. Days you moved between cities teach nothing (a morning
 * class before the drive to Zefat was still at home), nor do video calls,
 * all-day events and events you didn't accept.
 *
 * Returns hints { kind: 'hint', eventId, start, end, time, geo } for
 * buildTrips (options.hints).
 *
 * @param {any[]} events calendar events (recurringEventId and hangoutLink read)
 * @param {any[]} journal journal rows ({ city, country, country_code, start_date, end_date, coordinates })
 * @param {string} today
 */
export function learnHints(events, journal, today) {
  if (!today) return [];
  // Where your journal has you on each past day (null: two places that day).
  const cityOn = new Map();
  for (const row of journal || []) {
    if (!row?.city || !row.start_date) continue;
    const geo = {
      city: row.city, state: row.state || null, state_code: row.state_code || null,
      country: row.country || row.country_code, country_code: row.country_code || null,
      lat: row.coordinates?.lat ?? null, lng: row.coordinates?.lng ?? null,
    };
    for (const d of journalDays(row, today)) {
      if (d >= today) break; // only the past teaches
      const cur = cityOn.get(d);
      if (cur === undefined) cityOn.set(d, geo);
      else if (cur && placeKey(cur) !== placeKey(geo)) cityOn.set(d, null);
    }
  }

  const candidates = [];
  for (const ev of events || []) {
    if (!ev || ev.status === 'cancelled' || declined(ev) || unanswered(ev)) continue;
    if (ev.eventType && !['default', 'fromGmail'].includes(ev.eventType)) continue;
    if (!ev.start?.dateTime || ev.hangoutLink) continue; // all-day, or a video call
    if (VIRTUAL.test(String(ev.summary || ''))) continue; // "FaceTime with Alex", "Call Dana"
    const days = eventDays(ev);
    if (!days || daysBetween(days.start, days.end) > 1) continue;
    const location = String(ev.location || '').replace(/\s+/g, ' ').trim();
    if (location && !physicalLocation(location)) continue; // a link or a phone number
    const keys = [];
    if (ev.recurringEventId) keys.push(`series|${ev.recurringEventId}`);
    if (location) keys.push(`place|${location.toLowerCase()}`);
    if (keys.length) candidates.push({ id: String(ev.id), day: days.start, time: ev.start.dateTime.slice(11, 16), keys });
  }

  // The day a stay ends is the day you moved: either city could be right.
  const moved = new Set((journal || []).map((r) => r?.end_date).filter(Boolean));
  const learned = new Map();
  for (const c of candidates) {
    if (c.day >= today || !cityOn.has(c.day) || moved.has(c.day)) continue;
    const geo = cityOn.get(c.day);
    for (const k of c.keys) {
      const e = learned.get(k) || { geo: null, days: new Set(), mixed: false };
      if (!geo || (e.geo && placeKey(e.geo) !== placeKey(geo))) e.mixed = true;
      else e.geo = e.geo || geo;
      e.days.add(c.day);
      learned.set(k, e);
    }
  }
  const known = (k) => { const e = learned.get(k); return e && !e.mixed && e.geo && e.days.size >= 2; };

  const hints = [];
  for (const c of candidates) {
    const k = c.keys.find(known);
    if (k) hints.push({ kind: 'hint', eventId: c.id, start: c.day, end: c.day, time: c.time, geo: learned.get(k).geo });
  }
  return hints;
}

/**
 * signals: from findSignals. places: Map(place text -> geocoded place
 * { city, state, state_code, country, country_code, lat, lng } or null).
 * home: the user row (home_city, home_state, home_country, home_country_code,
 * home_lat, home_lng).
 * blocked: journal rows ({ start_date, end_date }) whose days are already
 * accounted for (trips you added or edited yourself); no trip touches them.
 *
 * Returns trips { place, start, end, key, eventIds, home, quiet, why } sorted
 * by start, without overlaps (a trip ends on the day the next one starts).
 * home: the stay is in your home city. why: see nightReason. quiet: not
 * somewhere we know you slept, so it's logged for your day counts but nobody
 * is emailed about it.
 *
 * @param {any[]} signals
 * @param {Map<string, any>} places
 * @param {any} home
 * hints: from learnHints, events your past places in a city; like a vague
 * meeting, they can only say you stayed where you already were.
 *
 * @param {{ maxFlightStayDays?: number, blocked?: any[], today?: string | null, hints?: any[] }} [options]
 */
export function buildTrips(signals, places, home, { maxFlightStayDays = 60, blocked = [], today = null, hints = [] } = {}) {
  const homeGeo = homePlace(home);
  // Everything around your home city counts as home (Ramat Gan is Tel Aviv).
  const atHomeOr = (geo) => (geo && homeGeo && isHome(geo, home) ? homeGeo : geo);
  // Meetings whose place is too vague to put you somewhere new can still say
  // you stayed where you already were: an exact address the geocoder wasn't
  // sure of, or a bare name near home (lookups lean towards home, so "Sarona
  // Market" is Tel Aviv; abroad a bare name could be any town).
  const weak = [];
  // Ahead of today only travel says where you'll be (a flight, a hotel, a
  // trip): a wedding or a dinner on your calendar is a plan, not a stay, and
  // plans change. Meetings count once their day has come.
  const planOnly = (s) => !!today && (s.kind === 'meeting' || s.kind === 'hint') && s.start > today;
  const located = signals
    .filter((s) => !planOnly(s))
    .map((s) => {
      const geo = places.get(s.place) || null;
      // A meeting only places you if its location is an exact address.
      const exact = s.kind === 'meeting' && exactAddress(String(s.text ?? s.place), geo);
      if (s.kind === 'meeting' && (geo?.weak || !exact)) {
        if (geo?.city && geo.country && (exact || (homeGeo && isHome(geo, home)))) weak.push({ ...s, geo: atHomeOr(geo) });
        return null;
      }
      return { ...s, geo: atHomeOr(geo) };
    })
    .filter((s) => s && s.geo && s.geo.city && s.geo.country);
  for (const h of hints) if (!planOnly(h) && h.geo?.city && h.geo.country) weak.push({ ...h, geo: atHomeOr(h.geo) });

  const off = new Set();
  for (const row of blocked) for (const d of journalDays(row, today)) off.add(d);

  // Even an exact-looking address can match a town of the same name abroad.
  // Abroad, a meeting only counts if its address names the city it matched or
  // the country, or a flight, hotel or trip puts you in that country around then.
  const flightsByTime = located.filter((s) => s.kind === 'flight').sort((a, b) => a.start.localeCompare(b.start));
  const travel = located.filter((s) => s.kind !== 'meeting').map((s) => {
    let end = s.end;
    if (s.kind === 'flight') {
      const next = flightsByTime.find((n) => n.start > s.start);
      if (next && daysBetween(s.start, next.start) <= maxFlightStayDays) end = next.start;
    }
    return { cc: countryOf(s.geo), start: addDays(s.start, -2), end: addDays(end, 2) };
  });
  const plausible = (s) => {
    if (s.kind !== 'meeting' || !homeGeo) return true;
    const cc = countryOf(s.geo);
    if (cc === homeGeo.country_code) return true;
    const text = String(s.text ?? s.place);
    if (namesCountry(text, s.geo) || streetAndCity(text, s.geo)) return true;
    return travel.some((t) => t.cc === cc && t.start <= s.start && s.start <= t.end);
  };
  for (let i = located.length - 1; i >= 0; i--) if (!plausible(located[i])) located.splice(i, 1);

  // Each day goes to its strongest signal; on a tie, the later one.
  const claims = new Map();
  const claim = (day, prio, order, sig) => {
    if (off.has(day)) return;
    const cur = claims.get(day);
    if (!cur || prio > cur.prio || (prio === cur.prio && order > cur.order)) claims.set(day, { prio, order, sig });
  };
  const orderOf = (s) => `${s.start}T${s.time || '00:00'}`;
  for (const s of located) {
    for (let d = s.start; d <= s.end; d = addDays(d, 1)) claim(d, PRIORITY[s.kind], orderOf(s), s);
  }

  // After a flight you stay put until your next flight (up to 60 days), unless
  // a meeting or a booking somewhere else says you've moved on, or you logged
  // those days yourself. Of two flights on one day (a connection), only the
  // last one counts.
  const flights = located.filter((s) => s.kind === 'flight').sort((a, b) => orderOf(a).localeCompare(orderOf(b)));
  for (let i = 0; i < flights.length; i++) {
    const f = flights[i];
    if (flights[i + 1] && flights[i + 1].start === f.start) continue;
    const next = flights.slice(i + 1).find((n) => n.start > f.start);
    if (!next || daysBetween(f.start, next.start) > maxFlightStayDays) continue;
    for (let d = addDays(f.start, 1); d < next.start; d = addDays(d, 1)) {
      if (off.has(d)) break;
      const cur = claims.get(d);
      if (cur && cur.prio > 1) {
        if (placeKey(cur.sig.geo) === placeKey(f.geo)) continue;
        break;
      }
      claim(d, 1, orderOf(f), f);
    }
  }

  // Consecutive days in one city -> one stay, bridging up to two empty days
  // (a weekend away), or a week at home (no meetings doesn't mean you left).
  const homeKey = homeGeo ? placeKey(homeGeo) : null;
  const runs = [];
  for (const day of [...claims.keys()].sort()) {
    const { sig } = claims.get(day);
    const k = placeKey(sig.geo);
    const last = runs[runs.length - 1];
    let joins = false;
    if (last && last.key === k) {
      const gap = daysBetween(last.last, day);
      joins = gap <= (k === homeKey ? 8 : 3);
      for (let d = addDays(last.last, 1); joins && d < day; d = addDays(d, 1)) if (off.has(d)) joins = false;
    }
    if (joins) {
      last.last = day;
      last.sigs.add(sig);
    } else {
      runs.push({ key: k, first: day, last: day, sigs: new Set([sig]) });
    }
  }

  // Every timed event of each day, to tell an evening there and the next
  // morning there (a night) from a visit.
  const dayEvents = new Map();
  for (const s of located) {
    if (s.kind !== 'meeting') continue;
    if (!dayEvents.has(s.start)) dayEvents.set(s.start, []);
    dayEvents.get(s.start).push({ time: s.time || '12:00', key: placeKey(s.geo) });
  }
  for (const list of dayEvents.values()) list.sort((a, b) => a.time.localeCompare(b.time));

  const usedKeys = new Set();
  const trips = runs.map((r, i) => {
    const next = runs[i + 1];
    const sigs = [...r.sigs].sort((a, b) => orderOf(a).localeCompare(orderOf(b)) || String(a.eventId).localeCompare(String(b.eventId)));
    const namer = sigs.reduce((best, s) => (NAMES[s.kind] > NAMES[best.kind] ? s : best), sigs[0]);
    const atHome = !!homeGeo && namer.geo === homeGeo;
    const domestic = !!homeGeo && homeGeo.country_code === String(namer.geo.country_code || '').toUpperCase();
    const why = atHome ? 'home' : nightReason(r, sigs, domestic, dayEvents);
    // An evening there on your last day: you sleep there and leave the next
    // day. Not after a day visit in your own country (you drive home).
    const lastEvents = dayEvents.get(r.last) || [];
    const lastEvent = lastEvents[lastEvents.length - 1];
    const evening = !!lastEvent && lastEvent.key === r.key && lastEvent.time >= EVENING && !(domestic && why === 'day visit');
    const end = (next && next.first === addDays(r.last, 1)) || evening ? addDays(r.last, 1) : r.last;
    let key = String(sigs[0].eventId);
    if (usedKeys.has(key)) key = `${key}@${r.first}`;
    usedKeys.add(key);
    return {
      place: namer.geo,
      start: r.first,
      end,
      key,
      eventIds: [...new Set(sigs.map((s) => String(s.eventId)))],
      home: atHome,
      quiet: !SHARED.has(why),
      why,
    };
  });
  return assumeHome(carryOn(trips, weak, blocked, off, homeGeo), blocked, home, homeGeo, today);
}

/**
 * Days ahead when your calendar has you at an address in person (a wedding, a
 * dinner): proposed, not certain. Plans change, so these never become stays
 * until the day comes (see planOnly in buildTrips); the Trips list shows them
 * apart, with a dashed outline. Only meetings at an exact address the geocoder
 * is sure of, and abroad only if the address names its city or country. Days a
 * trip already covers (a flight, a hotel) or that you logged yourself are left
 * to those.
 *
 * Returns [{ day, time, key, city, state, state_code, country, country_code }],
 * one per day (the day's latest), sorted by day.
 */
export function proposedDays(signals, places, home, trips, { today = null, blocked = [] } = {}) {
  if (!today) return [];
  const homeGeo = homePlace(home);
  const off = new Set();
  for (const row of blocked) for (const d of journalDays(row, today)) off.add(d);
  const covered = (day) => off.has(day) || (trips || []).some((t) => t.start <= day && day <= t.end);
  const byDay = new Map();
  for (const s of signals || []) {
    if (s.kind !== 'meeting' || s.start <= today || covered(s.start)) continue;
    const geo = places.get(s.place);
    const text = String(s.text ?? s.place);
    if (!geo?.city || !geo.country || geo.weak || !exactAddress(text, geo)) continue;
    const abroad = homeGeo && countryOf(geo) !== homeGeo.country_code;
    if (abroad && !namesCountry(text, geo) && !streetAndCity(text, geo)) continue;
    const place = homeGeo && isHome(geo, home) ? homeGeo : geo;
    const cur = byDay.get(s.start);
    if (cur && (cur.time || '') > (s.time || '')) continue;
    byDay.set(s.start, {
      day: s.start, time: s.time || null, key: String(s.eventId),
      city: place.city, state: place.state || null, state_code: place.state_code || null,
      country: place.country, country_code: place.country_code || null,
    });
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Something on your calendar in the city you're already in, a few days on,
 * means you stay there until then: a stay you logged runs on to the next
 * calendar stay in the same city, and a vague meeting there (one that can't
 * put you somewhere new) stretches your stay up to its day. Bridges up to 8
 * days at home, 3 away, and never across days you logged or a stay elsewhere.
 * Stays made only from a vague meeting are quiet (never emailed).
 */
function carryOn(trips, weak, blocked, off, homeGeo) {
  const homeKey = homeGeo ? placeKey(homeGeo) : null;
  const rows = blocked
    .filter((r) => r.start_date && r.end_date && r.city)
    .map((r) => ({ row: true, start: r.start_date, end: r.end_date, key: placeKey(r) }));
  const out = trips.map((t) => ({ ...t }));
  // The last stay before `day` (yours or the calendar's), if nothing else comes
  // between it and `day`, it's in the same city, and the gap is short.
  const before = (day, k, skip) => {
    const prev = [...rows, ...out.map((t) => ({ trip: t, start: t.start, end: t.end, key: placeKey(t.place) }))]
      .filter((a) => a.trip !== skip && a.start < day && a.end <= day)
      .reduce((best, a) => (!best || a.end > best.end ? a : best), null);
    if (!prev || prev.key !== k) return null;
    if (out.some((t) => t !== skip && t.start > prev.end && t.start <= day)) return null;
    if (daysBetween(prev.end, day) > (k === homeKey ? 8 : 3)) return null;
    for (let d = addDays(prev.end, 1); d < day; d = addDays(d, 1)) if (off.has(d)) return null;
    return prev;
  };

  // A calendar stay that picks up after one you logged starts where yours ends
  // (the sync then extends yours with it).
  for (const t of out) {
    const prev = before(t.start, placeKey(t.place), t);
    if (prev?.row) t.start = prev.end;
  }

  for (const s of [...weak].sort((a, b) => `${a.start}${a.time || ''}`.localeCompare(`${b.start}${b.time || ''}`))) {
    const day = s.start;
    // Taken by a stay, other than one handing over on this day.
    if (off.has(day) || out.some((t) => t.start <= day && day <= t.end && !(t.end === day && t.start < day))) continue;
    const prev = before(day, placeKey(s.geo), null);
    if (!prev) continue;
    // An evening there: you leave the next day.
    const end = (s.time || '') >= EVENING ? addDays(day, 1) : day;
    if (end <= prev.end) continue;
    if (prev.trip) {
      prev.trip.end = end;
      if (!prev.trip.eventIds.includes(String(s.eventId))) prev.trip.eventIds.push(String(s.eventId));
      continue;
    }
    const atHome = !!homeKey && placeKey(s.geo) === homeKey;
    let key = String(s.eventId);
    if (out.some((t) => t.key === key)) key = `${key}@${prev.end}`;
    out.push({
      place: s.geo, start: prev.end, end, key, eventIds: [String(s.eventId)],
      home: atHome, quiet: true, why: atHome ? 'home' : 'carried on',
    });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * Home until something says otherwise: when nothing covers today (no trip
 * from the calendar, nothing you logged) and your latest stay is at home, it
 * runs on up to today. A calendar stay is stretched; after a stay you logged,
 * a home stay starts where it ends (the sync extends yours with it). Marked
 * assumedHome: quiet, never emailed. A stay abroad is never assumed to go on.
 */
function assumeHome(trips, blocked, home, homeGeo, today) {
  if (!today || !homeGeo) return trips;
  if (trips.some((t) => t.start <= today && today <= t.end)) return trips;
  const rows = blocked.filter((r) => r.start_date && r.start_date <= today);
  if (rows.some((r) => !r.end_date || r.end_date >= today)) return trips;

  const latestTrip = trips.filter((t) => t.start <= today).reduce((a, t) => (!a || t.end > a.end ? t : a), null);
  const latestRow = rows.reduce((a, r) => (!a || r.end_date > a.end_date ? r : a), null);

  if (latestTrip && (!latestRow || latestTrip.end >= latestRow.end_date)) {
    if (latestTrip.home) Object.assign(latestTrip, { end: today, assumedHome: true });
    return trips;
  }
  if (!latestRow) return trips;
  const rowPlace = { city: latestRow.city, country_code: latestRow.country_code, lat: latestRow.coordinates?.lat, lng: latestRow.coordinates?.lng };
  if (!isHome(rowPlace, home)) return trips;
  const stay = {
    place: homeGeo, start: latestRow.end_date, end: today, key: 'home', eventIds: ['home'],
    home: true, quiet: true, why: 'home', assumedHome: true,
  };
  return [...trips, stay].sort((a, b) => a.start.localeCompare(b.start));
}

/** Where a Google account's trip keys start: '' for one connected before there could be several. */
export function prefixOf(conn) {
  return conn.event_prefix ?? `${conn.id}/`;
}

/**
 * Which connected account a calendar trip key came from. Keys are
 * '<prefix><calendar id>:<event id>' (see prefixOf). 'everyone' for a stay
 * made from all of them (an assumed stay at home); null when its account
 * isn't connected any more.
 */
export function accountOf(key, conns) {
  const k = String(key || '');
  if (/^home(@|$)/.test(k)) return 'everyone';
  if (/^[^:]*\//.test(k)) return conns.find((c) => prefixOf(c) && k.startsWith(prefixOf(c))) || null;
  return conns.find((c) => prefixOf(c) === '') || null;
}

/** Do two date ranges overlap, allowing same-day hand-overs (as the journal does)? */
export function overlaps(a, b) {
  const aEnd = a.end_date || '2099-12-31';
  const bEnd = b.end_date || '2099-12-31';
  return a.start_date < bEnd && b.start_date < aEnd;
}
