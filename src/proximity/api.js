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

/** A city we cover -> {slug, name}; otherwise the request is recorded -> {requested: true, label}. */
export async function requestCity(query, email) {
  const { data } = await waldo.functions.invoke('proximityRequestCity', email ? { query, email } : { query });
  return data;
}

/** `captchaToken`: Turnstile token; `website`: the honeypot field (empty for people). */
export async function subscribe(slug, email, { captchaToken = '', website = '' } = {}) {
  const { data } = await waldo.functions.invoke('proximitySubscribe', { slug, email, captchaToken, website });
  return data;
}
