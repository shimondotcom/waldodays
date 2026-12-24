// What Waldo writes in the location field of an X profile: "City, Country",
// the same two things the email signature and Slack status show. Plain JS so
// scripts/test-x-location.mjs can check it.

// X rejects a profile location longer than this.
export const MAX_LOCATION_LENGTH = 30;

/** "Tel Aviv, Israel", shortened until it fits; null without a city. */
export function formatLocation(place) {
  const city = place?.city?.trim();
  if (!city) return null;
  const options = [place.country, place.country_code]
    .map((c) => c?.trim())
    .filter(Boolean)
    .map((c) => `${city}, ${c}`);
  return [...options, city].find((o) => [...o].length <= MAX_LOCATION_LENGTH)
    || [...city].slice(0, MAX_LOCATION_LENGTH).join('').trim();
}
