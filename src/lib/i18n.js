// The website's language. Text goes through t() (see translate.js for how it
// works); translations are src/locales/<code>.json.
//
// src/main.jsx loads the language before it imports the app, and changing it
// reloads the page. That's what makes t() safe in module-level constants.

import { createTranslator, ENGLISH, findLanguage } from '../../supabase/functions/_shared/translate.js';

export { LANGUAGES } from '../../supabase/functions/_shared/translate.js';

const STORAGE_KEY = 'waldo-language';

let current = createTranslator(ENGLISH);

/** The language picked in the 🌐 menu in this browser, if any. */
export function savedLanguage() {
  try { return findLanguage(localStorage.getItem(STORAGE_KEY)); } catch { return undefined; } // storage blocked
}

// The language picked in the 🌐 menu, else the first of the browser's
// languages that Waldo has, else English.
export function preferredLanguage() {
  const saved = savedLanguage();
  if (saved) return saved;
  const wanted = navigator.languages?.length ? navigator.languages : [navigator.language];
  return wanted.map(findLanguage).find(Boolean) || ENGLISH;
}

export function setDictionary(language, messages) {
  current = createTranslator(language, messages);
}

export function saveLanguage(code) {
  try { localStorage.setItem(STORAGE_KEY, code); } catch { /* storage blocked */ }
}

export const language = () => current.language;
/** What createTranslator returned for this language, for code that takes one (the PDF). */
export const translator = () => current;

export const t = (text, vars) => current.t(text, vars);
export const tn = (n, one, other, vars) => current.tn(n, one, other, vars);
export const formatNumber = (n) => current.formatNumber(n);
export const formatDate = (date, style, timeZone) => current.formatDate(date, style, timeZone);
export const formatDateRange = (start, end, style, timeZone) => current.formatDateRange(start, end, style, timeZone);
export const timeAgo = (date) => current.timeAgo(date);
export const countryName = (code, fallback) => current.countryName(code, fallback);
export const countryLabel = (name) => current.countryLabel(name);
/** The country of a trip or place, which is saved with its English name. */
export const placeCountry = (place) => countryLabel(place?.country);
