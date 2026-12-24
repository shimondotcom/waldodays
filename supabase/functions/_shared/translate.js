// Translation, shared by the website (src/lib/i18n.js) and the emails
// (emailLocales/). Plain JavaScript with no imports or I/O, so the browser, the
// edge functions and Node all run it.
//
// English is written in the code and doubles as the key: t('Sign in'). A
// language is a dictionary { "English": "translation" }; a missing entry shows
// the English. `npm run i18n:check` lists what's missing.

// native: the name shown in the 🌐 menu. locale: for dates and numbers.
// font: a serif for headlines, for scripts Instrument Serif doesn't have.
export const LANGUAGES = [
  { code: 'en', native: 'English', locale: 'en-US' },
  { code: 'de', native: 'Deutsch', locale: 'de-DE' },
  { code: 'es', native: 'Español', locale: 'es' },
  { code: 'pt', native: 'Português', locale: 'pt-BR' },
  { code: 'he', native: 'עברית', locale: 'he-IL', rtl: true, font: 'Frank Ruhl Libre' },
  { code: 'ar', native: 'العربية', locale: 'ar-u-nu-latn-ca-gregory', rtl: true, font: 'Noto Naskh Arabic' },
  { code: 'zh', native: '简体中文', locale: 'zh-CN', font: 'Noto Serif SC' },
];
export const ENGLISH = LANGUAGES[0];

/** The language for a code or browser tag ("pt", "pt-BR"), or undefined when Waldo doesn't have it. */
export function findLanguage(tag) {
  const code = String(tag || '').toLowerCase().split(/[-_]/)[0];
  // Older browsers report Hebrew as "iw".
  return LANGUAGES.find((l) => l.code === (code === 'iw' ? 'he' : code));
}

const fill = (text, vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name] ?? '') : whole)) : text;

// What each date format shows. The language decides the order of the parts.
const DATE_STYLES = {
  day: { month: 'short', day: 'numeric' },
  date: { month: 'short', day: 'numeric', year: 'numeric' },
  longDay: { month: 'long', day: 'numeric' },
  longDate: { month: 'long', day: 'numeric', year: 'numeric' },
  weekdayYear: { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' },
  monthYear: { month: 'short', year: 'numeric' },
};

const UNITS = [['year', 31557600], ['month', 2629800], ['day', 86400], ['hour', 3600], ['minute', 60]];

/** @param {typeof LANGUAGES[number]} language @param {Record<string, string | Record<string, string>>} messages */
export function createTranslator(language, messages = {}) {
  const { locale } = language;
  const formatNumber = (n) => n.toLocaleString(locale);

  // t('Hi {name}', { name })
  const t = (text, vars) => fill(typeof messages[text] === 'string' ? messages[text] : text, vars);

  // tn(days, '{n} day', '{n} days') picks the plural form for a count, which
  // fills {n}. A translation lists the forms its language needs, by
  // Intl.PluralRules category, under the key "{n} day | {n} days".
  const tn = (n, one, other, vars) => {
    const forms = messages[`${one} | ${other}`];
    const all = { n: formatNumber(n), ...vars };
    if (!forms) return fill(n === 1 ? one : other, all);
    if (typeof forms === 'string') return fill(forms, all);
    return fill(forms[new Intl.PluralRules(locale).select(n)] ?? forms.other, all);
  };

  // timeZone: 'UTC' for a plain date with no time.
  const formatter = (style, timeZone) => new Intl.DateTimeFormat(locale, { ...DATE_STYLES[style], timeZone });
  const formatDate = (date, style = 'date', timeZone) => formatter(style, timeZone).format(new Date(date));
  const formatDateRange = (start, end, style = 'date', timeZone) =>
    formatter(style, timeZone).formatRange(new Date(start), new Date(end));

  // "3 hours ago"
  const timeAgo = (date) => {
    const seconds = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
    const [unit, size] = UNITS.find(([, s]) => seconds >= s) || UNITS[UNITS.length - 1];
    return new Intl.RelativeTimeFormat(locale).format(-Math.floor(seconds / size), unit);
  };

  // A country's name from its two-letter code; `fallback` is its English name.
  const countryName = (code, fallback = code) => {
    if (!code || language === ENGLISH) return fallback;
    try {
      return new Intl.DisplayNames([locale], { type: 'region' }).of(code) || fallback;
    } catch {
      return fallback;
    }
  };

  // The same from the English name that trips are saved with.
  const countryLabel = (name) => (name && language !== ENGLISH ? countryName(codeOfCountry(name), name) : name || '');

  return { language, t, tn, formatNumber, formatDate, formatDateRange, timeAgo, countryName, countryLabel };
}

// Names trips are saved with that differ from the ones in Intl.
const OTHER_NAMES = {
  usa: 'US', us: 'US', 'united states of america': 'US', uk: 'GB', england: 'GB', uae: 'AE', turkey: 'TR', korea: 'KR',
  'czech republic': 'CZ', macedonia: 'MK', bosnia: 'BA', 'bosnia and herzegovina': 'BA', 'hong kong': 'HK', macao: 'MO', macau: 'MO',
  myanmar: 'MM', palestine: 'PS', "cote d'ivoire": 'CI', 'ivory coast': 'CI', congo: 'CG', 'cape verde': 'CV', swaziland: 'SZ',
  'trinidad and tobago': 'TT', 'antigua and barbuda': 'AG',
};
let codes = null;
function codeOfCountry(name) {
  if (!codes) {
    codes = { ...OTHER_NAMES };
    const english = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const found = english.of(code)?.toLowerCase();
        // Retired codes share a name with the current one, which comes first (DE before DD would not).
        if (found && !(found in codes) && !['DD', 'BU', 'FX', 'SU', 'TP', 'YU', 'ZR', 'UK', 'YD', 'VD'].includes(code)) codes[found] = code;
      }
    }
  }
  return codes[String(name).trim().toLowerCase()];
}
