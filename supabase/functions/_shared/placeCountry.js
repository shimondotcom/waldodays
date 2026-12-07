// Geocoders (Mapbox, OpenStreetMap) put West Bank cities such as Hebron in
// "Palestinian Territories" (PS). Waldo files them under Israel instead.
// Shared by the edge functions and the web app.

// Gaza Strip governorates keep their geocoder country.
const GAZA_REGION_CODES = new Set(['PS-GZA', 'PS-DEB', 'PS-KYS', 'PS-NGZ', 'PS-RFH']);
const GAZA_NAMES = /gaza|deir al[- ]balah|khan yunis|khan younis|rafah/i;

const isPalestinianCountry = (place) =>
  String(place?.country_code || '').toUpperCase() === 'PS'
  || /^palestin/i.test(String(place?.country || '').trim());

const isGaza = (place) => {
  const code = String(place?.state_code || '').toUpperCase();
  if (GAZA_REGION_CODES.has(code) || GAZA_REGION_CODES.has(`PS-${code}`)) return true;
  return GAZA_NAMES.test(String(place?.state || ''));
};

/**
 * A geocoded place ({ city, state, state_code, country, country_code, ... })
 * with West Bank places moved to Israel. Other places are returned unchanged.
 */
export function normalizePlaceCountry(place) {
  if (!place || !isPalestinianCountry(place) || isGaza(place)) return place;
  const jerusalem = /^(PS-)?JEM$/i.test(String(place.state_code || '')) || /jerusalem/i.test(String(place.state || ''));
  return {
    ...place,
    country: 'Israel',
    country_code: 'IL',
    state: jerusalem ? 'Jerusalem' : 'Judea and Samaria',
    state_code: jerusalem ? 'IL-JM' : null,
  };
}
