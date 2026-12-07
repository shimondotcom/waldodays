// "Where are you?": someone answers once with a city and how long they're
// there. Shared by the edge functions and the app (browser).

// The answers to "How long are you there?", in the order they're offered.
// days: how long the answer lasts; null for "I live here" (kept until changed).
export const STAYS = [
  { key: 'day', label: 'Just today', days: 1 },
  { key: 'days', label: 'A few days', days: 3 },
  { key: 'week', label: 'About a week', days: 7 },
  { key: 'month', label: 'About a month', days: 30 },
  { key: 'home', label: 'I live here', days: null },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** When an answer with this stay ends (a Date), or null for "I live here". */
export function stayUntil(key, now = new Date()) {
  const stay = STAYS.find((s) => s.key === key);
  if (!stay) throw new Error(`Unknown stay ${key}`);
  return stay.days == null ? null : new Date(now.getTime() + stay.days * DAY_MS);
}

/**
 * Where a connection is, from what they told you: their latest answer while
 * it lasts, then where they live if known, else null.
 *   { city, state, country, country_code, lat, lng, is_home_base, until }
 * until is an ISO time for a stay, null for where they live.
 */
export function connectionPlace(conn, now = new Date()) {
  if (!conn) return null;
  if (conn.here_city && conn.here_until && new Date(conn.here_until) > now) {
    return {
      city: conn.here_city,
      state: conn.here_state || '',
      country: conn.here_country || '',
      country_code: conn.here_country_code || '',
      lat: conn.here_lat ?? null,
      lng: conn.here_lng ?? null,
      is_home_base: false,
      until: new Date(conn.here_until).toISOString(),
    };
  }
  if (conn.home_city) {
    return {
      city: conn.home_city,
      state: conn.home_state || '',
      country: conn.home_country || '',
      country_code: conn.home_country_code || '',
      lat: conn.home_lat ?? null,
      lng: conn.home_lng ?? null,
      is_home_base: true,
      until: null,
    };
  }
  return null;
}

/** "until Friday", "until Mar 4": when a stay ends, for the People list and map. */
export function untilLabel(until, now = new Date()) {
  if (!until) return '';
  const end = new Date(until);
  const days = (end - now) / DAY_MS;
  if (days <= 1) return 'today';
  if (days < 2) return 'until tomorrow';
  if (days < 6) return `until ${end.toLocaleDateString('en-US', { weekday: 'long' })}`;
  return `until ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
