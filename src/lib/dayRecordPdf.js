// The day record as a branded PDF: a cover with a map and days per country, the
// period month by month with the rules you follow, then one row per stay (the CSV has every day).
//
// Drawn with jsPDF as text and vector shapes, so it stays sharp, searchable and
// small. No I/O here: the fonts, logo and country shapes come in as `assets`
// (loadPdfAssets in dayRecordAssets.js), which lets scripts/test-day-record.mjs run it in Node.

import { createTranslator, ENGLISH } from '../../supabase/functions/_shared/translate.js';
import { BASIS, groupStays, summarize } from './dayRecord.js';
import { ruleNote } from './residencyRules.js';

const INK = '#1C1917';
const SOFT = '#57534E';
const MUTED = '#78716C';
const HAIRLINE = '#E7E5E4';
const PAPER = '#F7F4EF';
const LAND = '#DED8CD';
const BRAND = '#E0243A';
const BRAND_LIGHT = '#F0A3AB';
const WHITE = '#FFFFFF';

// The light colors of the bars on the Dashboard (DaysByYear.jsx), and the label color that reads on each.
const SLOTS = [
  ['#257de0', WHITE], ['#f47230', INK], ['#00b894', INK], ['#f2a600', INK],
  ['#ee7fac', INK], ['#008a17', WHITE], ['#6a4ce2', WHITE],
];
const OTHER = ['#a8a29e', INK];

const MARGIN = 48;
const TOP = 88; // first line of content below the running header
const BOTTOM = 46; // kept clear for the footer

// Inter and Instrument Serif only have Latin letters. Text in another script is
// drawn in that script's font (a name in `assets.fonts`), with any Latin in it.
const SCRIPTS = {
  hebrew: /[\u0590-\u05FF]/,
  arabic: /[\u0600-\u06FF]/,
  chinese: /[\u3000-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF]/,
};
const LANGUAGE_SCRIPTS = { he: 'hebrew', ar: 'arabic', zh: 'chinese' };
const scriptOf = (s) => Object.keys(SCRIPTS).find((script) => SCRIPTS[script].test(s));

/** The extra fonts a report needs: for its language, and for names and cities written in another script. */
export function scriptsNeeded(rows, name = '', languageCode = 'en') {
  const all = [name, ...rows.map((r) => `${r.country}${r.city}`)].join('');
  return Object.keys(SCRIPTS).filter((script) => LANGUAGE_SCRIPTS[languageCode] === script || SCRIPTS[script].test(all));
}

const idOf = (c) => c.code || c.name; // a few places have no code

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lighten = (hex, amount) => `#${hexToRgb(hex).map((v) => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('')}`;

/**
 * Builds the PDF report and returns a jsPDF document (call .save(name)).
 * @param {{rows, from, to, name?: string, rules?: object[], generated?: string, assets: object, translator?: object}} input
 *   rules: results from evaluateRule, shown as a summary
 *   translator: from createTranslator, for a report in another language
 */
export async function dayRecordPDF({ rows, from, to, name = '', rules = [], generated, assets, translator = createTranslator(ENGLISH) }) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const inner = W - 2 * MARGIN;
  const right = W - MARGIN;
  const { shapes, fonts, logo } = assets;
  const { t, tn, formatDate } = translator;
  // Hebrew and Arabic reports are laid out right to left. Everything below is
  // positioned as in English, and the drawing helpers mirror it.
  const rtl = !!translator.language.rtl;
  const mirror = (x, w = 0) => (rtl ? W - x - w : x);

  const longDate = (d) => formatDate(d, 'longDate', 'UTC');
  const shortDate = (d) => formatDate(d, 'date', 'UTC');
  /** "Logged", or the days that weren't: "3 assumed". */
  const basisLabel = ({ days, assumed, planned, country }) => {
    if (!country) return '';
    if (assumed === days) return t('Assumed');
    if (planned === days) return t('Planned');
    return [assumed && tn(assumed, '{n} assumed', '{n} assumed'), planned && tn(planned, '{n} planned', '{n} planned')].filter(Boolean).join(', ') || t('Logged');
  };
  // Short names, so a stay logged in more than one way fits on its line.
  const shortSources = { 'Google Calendar': t('Calendar'), 'Phone check-in': t('Phone'), 'Added by hand': t('By hand') };
  // A source can carry a note ('Added by hand, photo'), so a stay's sources are split up and each part named once.
  const sourcesLabel = (sources) => {
    const parts = [...new Set(sources.flatMap((s) => s.split(', ')))];
    return parts.length > 1 ? parts.map((s) => shortSources[s] || t(s)).join(', ') : t(parts[0] || '');
  };
  const placeName = (c) => (c.name ? translator.countryName(c.code, c.name) : t('Not logged'));
  const { countries, states } = summarize(rows);
  const known = countries.filter((c) => c.name);
  const period = t('{from} to {to}', { from: longDate(from), to: longDate(to) });
  let y = 0;

  for (const [family, data] of Object.entries(fonts)) {
    doc.addFileToVFS(`${family}.ttf`, data);
    doc.addFont(`${family}.ttf`, family, 'normal');
  }
  doc.setProperties({ title: `${t('Days by country')}, ${period}`, author: name, creator: 'Waldo (waldodays.com)' });

  // --- Drawing helpers -----------------------------------------------------

  const setFont = (s, size, font) => {
    const script = scriptOf(s);
    doc.setFont(fonts[script] ? script : font, 'normal');
    doc.setFontSize(size);
  };
  const widthOf = (s, size, font = 'sans') => {
    setFont(s, size, font);
    return doc.getTextWidth(s);
  };
  const text = (value, x, at, { size = 9, font = 'sans', color = INK, align = 'left' } = {}) => {
    // Left out: the invisible direction marks in translations, which would be drawn as
    // a box, and Arabic vowel signs, which keep jsPDF from joining some letters.
    const s = String(value ?? '').replace(/[\u200E\u200F\u064B-\u0652]/g, '');
    if (!s) return;
    setFont(s, size, font);
    doc.setTextColor(color);
    // Hebrew and Arabic are stored first letter first; jsPDF turns them into the order they're drawn in.
    const bidi = /[\u0590-\u06FF]/.test(s) && { isInputVisual: false, isOutputVisual: true, isInputRtl: rtl, isOutputRtl: false, isSymmetricSwapping: true };
    const side = rtl ? { left: 'right', right: 'left' }[align] || align : align;
    doc.text(s, mirror(x), at, { align: side, ...bidi });
  };
  /** Cuts text that's too wide, with an ellipsis. */
  const fit = (value, width, size, font) => {
    let s = String(value || '');
    if (widthOf(s, size, font) <= width) return s;
    while (s && widthOf(`${s}…`, size, font) > width) s = s.slice(0, -1);
    return `${s.trimEnd()}…`;
  };
  const wrap = (s, width, size) => {
    setFont(s, size, 'sans');
    if (scriptOf(s) !== 'chinese') return doc.splitTextToSize(s, width);
    // Chinese has no spaces: a line can end after any character, but doesn't start with punctuation.
    const lines = [''];
    for (const part of s.match(/([A-Za-z0-9.,+/-]+|.)[，。、；：！？）]*/gu) || []) {
      const last = lines.length - 1;
      if (lines[last] && doc.getTextWidth(lines[last] + part) > width) lines.push(part.trimStart());
      else lines[last] += part;
    }
    return lines;
  };
  const line = (x1, at, x2, color = HAIRLINE, width = 0.6) => {
    doc.setDrawColor(color);
    doc.setLineWidth(width);
    doc.line(mirror(x1), at, mirror(x2), at);
  };
  const box = (x, at, w, h, color, radius = 0) => {
    if (w <= 0) return;
    doc.setFillColor(color);
    const r = Math.min(radius, w / 2, h / 2);
    if (r) doc.roundedRect(mirror(x, w), at, w, h, r, r, 'F');
    else doc.rect(mirror(x, w), at, w, h, 'F');
  };
  const dashedBox = (x, at, w, h, color, radius) => {
    doc.setDrawColor(color);
    doc.setLineWidth(0.8);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.roundedRect(mirror(x + 0.4, w - 0.8), at + 0.4, w - 0.8, h - 0.8, radius, radius, 'S');
    doc.setLineDashPattern([], 0);
  };
  /** Fills one of the paths in travelShapes.json, which only use M, l and z. */
  const shape = (d, x, at, k, color, stroke) => {
    let px = 0;
    let py = 0;
    for (const [, cmd, args] of d.matchAll(/([Mlz])([^Mlz]*)/g)) {
      const n = (args.match(/-?\d*\.?\d+/g) || []).map(Number);
      if (cmd === 'z') doc.close();
      for (let i = 0; i + 1 < n.length; i += 2) {
        px = cmd === 'M' ? n[i] : px + n[i];
        py = cmd === 'M' ? n[i + 1] : py + n[i + 1];
        if (cmd === 'M' && i === 0) doc.moveTo(x + px * k, at + py * k);
        else doc.lineTo(x + px * k, at + py * k);
      }
    }
    doc.setFillColor(color);
    if (!stroke) {
      doc.fill();
      return;
    }
    doc.setDrawColor(stroke);
    doc.setLineWidth(0.4);
    doc.fillStroke();
  };
  const drawLogo = (x, at, h) => doc.addImage(logo.data, 'PNG', mirror(x, h * logo.ratio), at, h * logo.ratio, h, 'waldo-logo', 'FAST');

  const newPage = () => {
    doc.addPage();
    drawLogo(MARGIN - 1, 34, 20);
    text(fit(name, 200, 8), right, 42, { size: 8, font: 'semibold', align: 'right' });
    text(period, right, name ? 53 : 47, { size: 8, color: MUTED, align: 'right' });
    line(MARGIN, 66, right);
    y = TOP;
  };
  const room = (needed) => {
    if (y + needed > H - BOTTOM) newPage();
  };

  // --- Cover ---------------------------------------------------------------

  box(0, 0, W, H, PAPER);
  drawLogo(MARGIN - 1, 40, 28);
  text(t('Made on {date}', { date: longDate(generated || new Date().toISOString().slice(0, 10)) }), right, 58, { size: 8.5, color: MUTED, align: 'right' });

  text(t('Days by country'), MARGIN - 1, 128, { size: rtl ? 38 : 42, font: 'serif' });
  if (name) text(fit(name, inner, 12, 'semibold'), MARGIN, 154, { size: 12, font: 'semibold' });
  text(period, MARGIN, name ? 171 : 152, { size: 10.5, color: SOFT });

  // Places you've only planned to go are lighter.
  const visited = new Map(known.map((c) => [idOf(c), c.planned === c.days ? BRAND_LIGHT : BRAND]));
  const { world } = shapes;
  const mapK = inner / world.size[0];
  const mapY = 184;
  if (world.other) shape(world.other, MARGIN, mapY, mapK, LAND, PAPER);
  const land = Object.entries(world.countries);
  for (const [code, d] of land) if (!visited.has(code)) shape(d, MARGIN, mapY, mapK, LAND, PAPER);
  for (const [code, d] of land) if (visited.has(code)) shape(d, MARGIN, mapY, mapK, visited.get(code), PAPER);
  for (const [code, color] of visited) {
    if (!world.dots[code]) continue;
    doc.setFillColor(color);
    doc.setDrawColor(PAPER);
    doc.setLineWidth(0.6);
    doc.circle(MARGIN + world.dots[code][0] * mapK, mapY + world.dots[code][1] * mapK, 2.8, 'FD');
  }

  const basisDays = (basis) => rows.filter((r) => r.basis === basis).length;
  const stats = [
    [rows.length, tn(rows.length, 'day', 'days')],
    [visited.size, tn(visited.size, 'country', 'countries')],
    [basisDays(BASIS.logged), t('logged')],
    [basisDays(BASIS.assumed), t('assumed')],
    [basisDays(BASIS.planned), t('planned')],
    [basisDays(BASIS.unknown), t('not logged')],
  ].filter(([n], i) => n || i < 3);
  y = 454;
  stats.forEach(([n, label], i) => {
    const x = MARGIN + (inner / stats.length) * i;
    text(n, x, y, { size: 28, font: 'serif' });
    text(label, x, y + 14, { size: 8.5, color: SOFT });
  });
  y += 42;

  // Days per country
  const cols = { bar: MARGIN + 176, days: MARGIN + 356, share: MARGIN + 402, assumed: MARGIN + 454, planned: right };
  const barWidth = 134;
  const countryHeader = () => {
    const style = { size: 8, color: MUTED };
    text(t('Country'), MARGIN, y, style);
    text(t('Days'), cols.days, y, { ...style, align: 'right' });
    text('%', cols.share, y, { ...style, align: 'right' });
    text(t('Assumed'), cols.assumed, y, { ...style, align: 'right' });
    text(t('Planned'), cols.planned, y, { ...style, align: 'right' });
    line(MARGIN, y + 7, right, LAND);
    y += 7;
  };
  countryHeader();
  const rowHeight = Math.max(17, Math.min(28, (H - BOTTOM - y) / countries.length));
  const most = Math.max(...countries.map((c) => c.days), 1);
  for (const c of countries) {
    if (y + rowHeight > H - BOTTOM) {
      newPage();
      countryHeader();
    }
    const base = y + rowHeight / 2 + 3.2;
    const icon = Math.min(17, rowHeight - 5);
    const d = shapes.countries[c.code];
    if (d) shape(d, mirror(MARGIN, icon), y + (rowHeight - icon) / 2, icon / 100, INK);
    text(fit(placeName(c), 140, 10, 'semibold'), MARGIN + 26, base, { size: 10, font: 'semibold', color: c.name ? INK : MUTED });
    box(cols.bar, y + rowHeight / 2 - 3, Math.max(2, (c.days / most) * barWidth), 6, c.name ? BRAND : LAND, 2);
    text(c.days, cols.days, base, { size: 10, font: 'semibold', align: 'right' });
    const share = (c.days / rows.length) * 100;
    text(share < 1 ? '<1%' : `${Math.round(share)}%`, cols.share, base, { color: SOFT, align: 'right' });
    text(c.assumed || '–', cols.assumed, base, { color: c.assumed ? SOFT : MUTED, align: 'right' });
    text(c.planned || '–', cols.planned, base, { color: c.planned ? SOFT : MUTED, align: 'right' });
    y += rowHeight;
    if (c !== countries[countries.length - 1]) line(MARGIN, y, right, y > H - BOTTOM ? HAIRLINE : LAND, 0.4);
  }

  // --- Month by month ------------------------------------------------------

  const months = new Map();
  for (const r of rows) {
    const key = r.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(r);
  }
  const slotOf = new Map(known.map((c, i) => [idOf(c), SLOTS[i] || OTHER]));
  const names = new Map(known.map((c) => [idOf(c), placeName(c)]));

  const heading = (s, needed) => {
    room(needed);
    text(s, MARGIN - 0.5, y + 12, { size: 22, font: 'serif' });
    y += 32;
  };

  if (doc.getNumberOfPages() === 1) newPage();
  else y += 34; // after a long list of countries
  heading(t('Month by month'), 90 + months.size * 21);
  const cell = (inner - 64) / 31;
  const stripX = MARGIN + 64;
  for (const day of [1, 5, 10, 15, 20, 25, 30]) text(day, stripX + (day - 0.5) * cell, y, { size: 7, color: MUTED, align: 'center' });
  y += 6;
  for (const [key, days] of months) {
    room(21);
    text(formatDate(`${key}-01`, 'monthYear', 'UTC'), MARGIN, y + 11.5, { size: 8.5, color: SOFT });
    // Days in a row in the same place, on the same basis, are one block.
    const runs = [];
    for (const r of days) {
      const last = runs[runs.length - 1];
      if (last && last.id === (r.countryCode || r.country) && last.basis === r.basis) last.days++;
      else runs.push({ id: r.countryCode || r.country, basis: r.basis, start: Number(r.date.slice(8)), days: 1 });
    }
    for (const run of runs) {
      const x = stripX + (run.start - 1) * cell;
      const w = run.days * cell - 1.2;
      const [fill, label] = slotOf.get(run.id) || [];
      if (!fill) {
        box(x, y + 7.5, w, 2, HAIRLINE);
        continue;
      }
      const sure = run.basis === BASIS.logged;
      box(x, y, w, 17, sure ? fill : lighten(fill, run.basis === BASIS.assumed ? 0.55 : 0.8), 2.5);
      if (run.basis === BASIS.planned) {
        dashedBox(x, y, w, 17, fill, 2.2);
      }
      const full = names.get(run.id);
      const s = [full, run.id].find((label) => widthOf(label, 7.5, 'semibold') <= w - 7);
      if (s) text(s, x + 4, y + 11.2, { size: 7.5, font: 'semibold', color: sure ? label : INK });
    }
    y += 21;
  }

  // What the colors and shades mean
  y += 13;
  let x = MARGIN;
  const key = (label, draw) => {
    const w = 13 + widthOf(label, 8) + 14;
    if (x + w > right + 14) {
      x = MARGIN;
      y += 14;
    }
    draw(x, y - 7);
    text(label, x + 13, y, { size: 8, color: SOFT });
    x += w;
  };
  for (const c of known.slice(0, SLOTS.length)) key(placeName(c), (kx, ky) => box(kx, ky, 8, 8, slotOf.get(idOf(c))[0], 2));
  if (known.length > SLOTS.length) key(t('Other countries'), (kx, ky) => box(kx, ky, 8, 8, OTHER[0], 2));
  if (basisDays(BASIS.assumed)) key(t('Lighter: assumed'), (kx, ky) => box(kx, ky, 8, 8, lighten(MUTED, 0.55), 2));
  if (basisDays(BASIS.planned)) key(t('Dashed: planned'), (kx, ky) => dashedBox(kx, ky, 8, 8, MUTED, 2));
  if (basisDays(BASIS.unknown)) key(t('Not logged'), (kx, ky) => box(kx, ky + 3, 8, 2, LAND));
  y += 26;

  // --- US states -----------------------------------------------------------

  if (states.length) {
    const perRow = 3;
    const gap = 24;
    const w = (inner - gap * (perRow - 1)) / perRow;
    heading(t('US states'), 60);
    y -= 6;
    for (let i = 0; i < states.length; i += perRow) {
      room(22);
      states.slice(i, i + perRow).forEach((s, j) => {
        const sx = MARGIN + j * (w + gap);
        const state = shapes.states[s.state];
        if (state) shape(state.d, mirror(sx, 14), y + 3, 0.14, INK);
        text(fit(t(state?.name || s.state), w - 60, 9), sx + 22, y + 13, { size: 9 });
        text(s.days, sx + w, y + 13, { size: 9, font: 'semibold', align: 'right' });
        line(sx, y + 21, sx + w);
      });
      y += 22;
    }
    y += 20;
  }

  // --- Rules ---------------------------------------------------------------

  if (rules.length) {
    const gap = 14;
    const pad = 14;
    const w = (inner - gap) / 2;
    const cards = rules.map((r) => ({
      ...r,
      // FEIE is a target to reach; the others are lines to stay under.
      target: r.id === 'feie-330',
      total: r.id === 'feie-330' ? r.used : r.used + r.planned,
      lines: wrap(ruleNote(r, translator), w - 2 * pad, 8.5),
    }));
    const heightOf = (c) => 82 + c.lines.length * 11;
    heading(t('Your rules'), 40 + heightOf(cards[0]));
    for (let i = 0; i < cards.length; i += 2) {
      const pair = cards.slice(i, i + 2);
      const h = Math.max(...pair.map(heightOf));
      room(h);
      pair.forEach((c, j) => {
        const cx = MARGIN + j * (w + gap);
        const barW = w - 2 * pad;
        box(cx, y, w, h, PAPER, 8);
        text(fit(t(c.label), barW, 9.5, 'semibold'), cx + pad, y + 21, { size: 9.5, font: 'semibold' });
        text(c.total, cx + pad, y + 48, { size: 26, font: 'serif' });
        text(tn(c.limit, 'of {n} day', 'of {n} days'), cx + pad + widthOf(String(c.total), 26, 'serif') + 5, y + 48, { size: 8.5, color: MUTED });
        if (c.planned > 0 && !c.target) text(t('{used} so far + {planned} planned', { used: c.used, planned: c.planned }), cx + w - pad, y + 48, { size: 8, color: MUTED, align: 'right' });
        const part = (n) => Math.min(1, n / c.limit) * barW;
        box(cx + pad, y + 57, barW, 5, LAND, 2.5);
        if (c.total) box(cx + pad, y + 57, Math.max(5, part(c.total)), 5, c.total > c.used ? BRAND_LIGHT : BRAND, 2.5);
        if (c.used && c.total > c.used) box(cx + pad, y + 57, Math.max(5, part(c.used)), 5, BRAND, 2.5);
        c.lines.forEach((l, n) => text(l, cx + pad, y + 77 + n * 11, { size: 8.5, color: SOFT }));
      });
      y += h + gap;
    }
  }

  // --- Every stay ----------------------------------------------------------

  const stays = groupStays(rows);
  const STAY = 19;
  // Dates are longer in some languages.
  const dateWidth = Math.max(60, ...stays.map((s) => widthOf(shortDate(s.to), 8.5))) + 10;
  const cx = { from: MARGIN, to: MARGIN + dateWidth, days: MARGIN + dateWidth + 88, place: MARGIN + dateWidth + 106, source: MARGIN + 330, basis: right };
  const stayHeader = () => {
    const style = { size: 8, color: MUTED };
    text(t('From'), cx.from, y, style);
    text(t('To'), cx.to, y, style);
    text(t('Days'), cx.days, y, { ...style, align: 'right' });
    text(t('Place'), cx.place, y, style);
    text(t('Source'), cx.source, y, style);
    text(t('Basis'), cx.basis, y, { ...style, align: 'right' });
    line(MARGIN, y + 7, right, LAND);
    y += 7;
  };
  // Starts below the rest when a good part of the list fits there.
  y += 14;
  heading(t('Every stay'), 60 + Math.min(stays.length, 8) * STAY);
  stayHeader();
  stays.forEach((s, i) => {
    if (y + STAY > H - BOTTOM) {
      newPage();
      stayHeader();
    } else if (i) line(MARGIN, y, right, HAIRLINE, 0.4);
    const base = y + STAY / 2 + 3;
    const basis = basisLabel(s);
    const slot = slotOf.get(s.countryCode || s.country);
    text(shortDate(s.from), cx.from, base, { size: 8.5, color: SOFT });
    text(shortDate(s.to), cx.to, base, { size: 8.5, color: SOFT });
    text(s.days, cx.days, base, { size: 9, font: 'semibold', align: 'right' });
    if (slot) box(cx.place, y + STAY / 2 - 3, 6, 6, slot[0], 1.8);
    const country = fit(s.country ? placeName({ code: s.countryCode, name: s.country }) + (s.state ? `, ${s.state}` : '') : t('Not logged'), 150, 9, 'semibold');
    text(country, cx.place + 12, base, { size: 9, font: 'semibold', color: s.country ? INK : MUTED });
    const cityX = cx.place + 12 + widthOf(country, 9, 'semibold') + 6;
    const cityWidth = cx.source - 10 - cityX;
    if (s.city && cityWidth > 20) text(fit(s.city, cityWidth, 8.5), cityX, base, { size: 8.5, color: SOFT });
    const basisWidth = widthOf(basis, 8.5);
    text(fit(sourcesLabel(s.sources), right - basisWidth - 10 - cx.source, 8.5), cx.source, base, { size: 8.5, color: SOFT });
    text(basis, cx.basis, base, { size: 8.5, color: MUTED, align: 'right' });
    y += STAY;
  });

  // --- Footer on every page ------------------------------------------------

  const smallPrint = wrap(t('Assumed: no trip logged that day, counted where you last were. Planned: from your calendar, not yet happened. Not tax or legal advice.'), inner - 32, 6.8);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    smallPrint.forEach((s, n) => text(s, MARGIN, H - 28 + n * 9, { size: 6.8, color: MUTED }));
    text(`${i} / ${pages}`, right, H - 28, { size: 7.5, color: MUTED, align: 'right' });
  }
  return doc;
}
