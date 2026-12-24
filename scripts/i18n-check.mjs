// Checks the translations: npm run i18n:check
//
// Finds every English text in the code (t, tn, tx and msg calls, plus the lists
// below that hold their text as data) and compares it with the dictionaries:
// src/locales/<code>.json for the website, emailLocales/<code>.js for emails.
// A text with no translation shows in English, so this only fails the check,
// not the site. `--list site` or `--list email` prints the English texts.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import { LANGUAGES } from '../supabase/functions/_shared/translate.js';
import { FREE_FEATURES, PAID_FEATURES, PLAN_FEATURES } from '../supabase/functions/_shared/plans.js';
import { FEATURES } from '../src/content/features.js';
import { OPEN_SOURCE_POINTS } from '../src/content/selfHost.js';
import { RULES } from '../src/lib/residencyRules.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(root + path, 'utf8');
const filesIn = (dir) => readdirSync(root + dir, { recursive: true }).map((f) => `${dir}/${f}`).filter((f) => /\.(jsx?|ts)$/.test(f));

/** The strings an argument can be: 'a', or a ? 'a' : 'b'. */
function strings(node) {
  if (!node) return [];
  if (node.type === 'StringLiteral') return [node.value];
  if (node.type === 'TemplateLiteral' && !node.expressions.length) return [node.quasis[0].value.cooked];
  if (node.type === 'ConditionalExpression') return [...strings(node.consequent), ...strings(node.alternate)];
  return [];
}

function textsIn(path) {
  const found = [];
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (node.type === 'CallExpression') {
      const name = node.callee.name || node.callee.property?.name;
      if (['t', 'tx', 'msg'].includes(name)) found.push(...strings(node.arguments[0]));
      if (name === 'tn') {
        const [one, other] = node.arguments.slice(1, 3).map((a) => strings(a)[0]);
        if (one && other) found.push(`${one} | ${other}`);
      }
    }
    for (const key of Object.keys(node)) if (key !== 'loc') visit(node[key]);
  };
  visit(parse(read(path), { sourceType: 'module', plugins: ['jsx', ...(path.endsWith('.ts') ? ['typescript'] : [])] }).program);
  return found;
}

const shapes = JSON.parse(read('src/content/travelShapes.json'));
const { DEFAULT_TEMPLATES: _, ...templates } = await import('../supabase/functions/_shared/emailTemplates.js');
const pitch = [];
templates.emailTemplates({ t: (s) => { pitch.push(s); return s; } });

const TEXTS = {
  site: [
    ...filesIn('src').filter((f) => !f.includes('/admin/')).flatMap(textsIn),
    ...FEATURES.flatMap((f) => [
      f.name, f.summary, ...f.title, f.intro, ...(f.steps || []).flat(), ...(f.points || []).flat(), ...f.faq.flat(),
    ]),
    ...OPEN_SOURCE_POINTS.flatMap((p) => [p.title, p.body]),
    ...FREE_FEATURES, ...PAID_FEATURES, ...PLAN_FEATURES.flat().filter((v) => typeof v === 'string'),
    ...RULES.flatMap((r) => [r.label, r.short, r.about]),
    ...Object.values(shapes.continent), ...Object.values(shapes.states).map((s) => s.name),
    'Google Calendar', 'Phone check-in', 'Added by hand', 'iPhone photos', 'photo', // dayRecord.js sources
  ],
  email: [
    ...filesIn('supabase/functions').flatMap(textsIn),
    ...textsIn('scripts/auth-emails.mjs'),
    ...textsIn('src/lib/limitAlerts.js'), ...textsIn('src/lib/residencyRules.js'),
    ...pitch,
    ...RULES.map((r) => r.label),
  ],
};
for (const kind of Object.keys(TEXTS)) TEXTS[kind] = [...new Set(TEXTS[kind].filter(Boolean))];

const list = process.argv.indexOf('--list');
if (list > 0) {
  console.log(JSON.stringify(TEXTS[process.argv[list + 1]], null, 1));
  process.exit();
}

// {name}, {{name}}, {{#name}}, <0> and HTML tags have to survive translation.
const slots = (s) => [...new Set(s.match(/\{+[#/]?\w+\}+|<\/?\w+\/?/g) || [])].sort().join(' ');
let problems = 0;
const problem = (text) => {
  problems++;
  console.error(text);
};

for (const { code, locale } of LANGUAGES.slice(1)) {
  const dictionaries = {
    site: JSON.parse(read(`src/locales/${code}.json`)),
    email: (await import(`../supabase/functions/_shared/emailLocales/${code}.js`)).default,
  };
  const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  for (const [kind, dictionary] of Object.entries(dictionaries)) {
    const where = `${code} ${kind}:`;
    for (const text of TEXTS[kind]) if (!(text in dictionary)) problem(`${where} missing "${text}"`);
    for (const [text, translation] of Object.entries(dictionary)) {
      if (!TEXTS[kind].includes(text)) problem(`${where} no longer used "${text}"`);
      if (typeof translation === 'string') {
        // An empty string drops the text on purpose ("Hi there" is just "Hallo").
        if (translation && slots(translation.replace(/\{\{[#/]\w+\}\}/g, '')) !== slots(text)) problem(`${where} different placeholders in "${text}"`);
        continue;
      }
      const missing = categories.filter((c) => !(c in translation) && c !== 'many');
      if (missing.length) problem(`${where} no ${missing.join(', ')} form for "${text}"`);
      const [one, other] = text.split(' | ');
      for (const [c, form] of Object.entries(translation)) {
        // The singular may say "a day" with no number.
        const ok = [slots(other), slots(one), ...(c === 'other' ? [] : [slots(other).replace(/\{n\} ?/, '').trim()])];
        if (!ok.includes(slots(form))) problem(`${where} different placeholders in "${text}" (${c})`);
      }
    }
  }
  for (const [text, translation] of Object.entries(dictionaries.email)) {
    const site = dictionaries.site[text];
    if (site && JSON.stringify(site) !== JSON.stringify(translation)) problem(`${code}: "${text}" is translated differently in emails`);
  }
}
if (problems) {
  console.error(`\n${problems} to fix`);
  process.exit(1);
}
console.log(`translations: ok (${TEXTS.site.length} website texts, ${TEXTS.email.length} email texts, ${LANGUAGES.length} languages)`);
