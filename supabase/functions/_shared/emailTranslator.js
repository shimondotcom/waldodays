// The language an email goes out in, and its translations (emailLocales/<code>.js).
import { createTranslator, ENGLISH, findLanguage } from './translate.js';
import ar from './emailLocales/ar.js';
import de from './emailLocales/de.js';
import es from './emailLocales/es.js';
import he from './emailLocales/he.js';
import pt from './emailLocales/pt.js';
import zh from './emailLocales/zh.js';

const DICTIONARIES = { ar, de, es, he, pt, zh };

/** The translator for a language code (users.language), English when it's missing or unknown. */
export function emailTranslator(code) {
  const language = findLanguage(code) || ENGLISH;
  return createTranslator(language, DICTIONARIES[language.code]);
}

/**
 * The translator for an email to someone in a Waldo user's People: their own
 * language when they use Waldo too, else the sender's.
 * @param {object | null | undefined} recipient their users row, if they have one
 * @param {object} sender users row
 */
export const contactTranslator = (recipient, sender) => emailTranslator(recipient ? recipient.language : sender?.language);
