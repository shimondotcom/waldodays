import { preferredLanguage, setDictionary } from '@/lib/i18n';

const DICTIONARIES = {
  de: () => import('@/locales/de.json'),
  es: () => import('@/locales/es.json'),
  pt: () => import('@/locales/pt.json'),
  he: () => import('@/locales/he.json'),
  ar: () => import('@/locales/ar.json'),
  zh: () => import('@/locales/zh.json'),
};

// Sets the page's language, direction and headline font before the app loads.
// If a dictionary can't be fetched the page stays in English.
export async function loadLanguage() {
  const language = preferredLanguage();
  if (!DICTIONARIES[language.code]) return;
  try {
    setDictionary(language, (await DICTIONARIES[language.code]()).default);
  } catch (e) {
    console.error('Loading the language failed', e);
    return;
  }
  const html = document.documentElement;
  html.lang = language.code;
  html.dir = language.rtl ? 'rtl' : 'ltr';
  if (language.font) {
    const link = Object.assign(document.createElement('link'), {
      rel: 'stylesheet',
      href: `https://fonts.googleapis.com/css2?family=${language.font.replace(/ /g, '+')}:wght@400&display=swap`,
    });
    document.head.append(link);
    html.style.setProperty('--font-headline', `"${language.font}"`);
  }
}
