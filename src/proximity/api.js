// Data for the Proximity pages. The server-rendered pages (api/proximity.js)
// put the data they used in window.__PROXIMITY__, so the first render needs no
// extra request; later navigation calls the edge functions.
import { waldo } from '@/api/waldoClient';

/** @type {any} */
const win = typeof window !== 'undefined' ? window : {};

function boot() {
  try {
    return win.__PROXIMITY__ || null;
  } catch {
    return null;
  }
}

/** Data the server already sent for this path, if any (read once). */
export function takeBootData(path) {
  const data = boot();
  if (!data || data.path !== path) return null;
  win.__PROXIMITY__ = null;
  return data;
}

let citiesPromise = null;
export function getCities() {
  const preset = boot()?.cities;
  if (preset) return Promise.resolve(preset);
  citiesPromise ??= waldo.functions.invoke('proximityCities').then((r) => r.data.cities).catch((e) => {
    citiesPromise = null;
    throw e;
  });
  return citiesPromise;
}

export async function getGuide(slug, issue) {
  const { data } = await waldo.functions.invoke('proximityGuide', issue ? { slug, issue } : { slug });
  return data;
}

export async function requestCity(query) {
  const { data } = await waldo.functions.invoke('proximityRequestCity', { query });
  return data;
}

export async function searchPlaces(query) {
  const { data } = await waldo.functions.invoke('searchLocations', { query });
  return (data?.locations || []).filter((l) => l.city);
}

export async function subscribe(slug, email) {
  const { data } = await waldo.functions.invoke('proximitySubscribe', { slug, email });
  return data;
}
