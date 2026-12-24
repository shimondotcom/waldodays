// How the stamps and patches look, shared by the profile page (TravelHistory.jsx,
// drawn as SVG) and the picture people copy (shareImage.js, drawn on a canvas).
import shapes from '@/content/travelShapes.json';
import { countryName as localName, t, tn } from '@/lib/i18n';

const NAMES = { HK: 'Hong Kong', MO: 'Macao', PS: 'Palestine', XK: 'Kosovo', TR: 'Turkey' };
const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;

export const countryName = (code) => localName(code, NAMES[code] || regionNames?.of(code) || code);
export const stateName = (code) => t(shapes.states[code].name);
export const byName = (codes, name) => [...codes].sort((a, b) => name(a).localeCompare(name(b)));
export const countOf = {
  countries: (n) => tn(n, '{n} country', '{n} countries'),
  continents: (n) => tn(n, '{n} continent', '{n} continents'),
  states: (n) => tn(n, '{n} US state', '{n} US states'),
};
export const countContinents = (codes) => new Set(codes.map((c) => shapes.continent[c]).filter(Boolean)).size;

export const pick = (list, i) => list[i % list.length];

// Class names for the page; hex (the same colors in light mode) for the picture.
export const INKS = [
  { text: 'text-brand', hex: '#E0243A' },
  { text: 'text-indigo-700', hex: '#4338CA' },
  { text: 'text-emerald-700', hex: '#047857' },
  { text: 'text-purple-700', hex: '#7E22CE' },
  { text: 'text-amber-700', hex: '#B45309' },
  { text: 'text-sky-700', hex: '#0369A1' },
  { text: 'text-pink-700', hex: '#BE185D' },
];
export const PATCHES = [
  { bg: 'bg-emerald-700', hex: '#047857' },
  { bg: 'bg-indigo-700', hex: '#4338CA' },
  { bg: 'bg-brand', hex: '#E0243A' },
  { bg: 'bg-amber-700', hex: '#B45309' },
  { bg: 'bg-sky-700', hex: '#0369A1' },
  { bg: 'bg-purple-700', hex: '#7E22CE' },
  { bg: 'bg-pink-700', hex: '#BE185D' },
];
const TILTS = [-5, 3, -2, 6, -4, 2, 5, -6, 4];
const FRAME_ORDER = ['circle', 'wide', 'octagon', 'tall', 'circle', 'octagon', 'wide', 'tall', 'octagon'];

const roundedRect = (x, y, w, h, r) => `M${x + r} ${y}h${w - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${h - r * 2}a${r} ${r} 0 0 1 ${-r} ${r}h${r * 2 - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${r * 2 - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

// Borders, as paths in a 120 x 120 box. `inset` draws the thinner inner line.
const FRAMES = {
  circle: (inset) => {
    const r = 56 - inset;
    return `M${60 - r} 60a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
  },
  tall: (inset) => roundedRect(8 + inset, 4 + inset, 104 - inset * 2, 112 - inset * 2, 12 - inset),
  octagon: (inset) => {
    const a = 5 + inset, b = 115 - inset, c = 33 + inset * 0.4, d = 87 - inset * 0.4;
    return `M${c} ${a}L${d} ${a} ${b} ${c} ${b} ${d} ${d} ${b} ${c} ${b} ${a} ${d} ${a} ${c}z`;
  },
  wide: (inset) => roundedRect(3 + inset, 14 + inset, 114 - inset * 2, 92 - inset * 2, 5),
};
// Where the words sit in the straight-edged frames, and how wide they can be.
const WORDS = {
  wide: { top: 32, bottom: 98, name: 98, continent: 90 },
  octagon: { top: 30, bottom: 99, name: 62, continent: 45 },
  tall: { top: 25, bottom: 106, name: 88, continent: 90 },
};

// Letters shrink to fit, so "United Arab Emirates" stays inside the border.
const fit = (text, width, max) => Math.min(max, width / (text.length * 0.7));

/** Everything needed to draw one country's stamp, in a 120 x 120 box. */
export function stampFor(code, index) {
  const frame = pick(FRAME_ORDER, index);
  const round = frame === 'circle';
  const name = countryName(code).toUpperCase();
  const continent = t(shapes.continent[code] || '').toUpperCase();
  const words = WORDS[frame];
  return {
    ink: pick(INKS, index),
    tilt: pick(TILTS, index),
    round,
    border: FRAMES[frame](0),
    innerBorder: FRAMES[frame](4.5),
    dashed: frame === 'octagon',
    name: { text: name, y: words?.top, size: round ? fit(name, 112, 11.5) : fit(name, words.name, 13), spacing: round ? 0.8 : 0.6 },
    continent: { text: continent, y: words?.bottom, size: round ? 6.5 : fit(continent, words.continent, 6.5), spacing: round ? 1.2 : 1 },
    outline: { d: shapes.countries[code], x: round ? 36 : 34, y: round ? 35 : 36, size: round ? 48 : 52 },
  };
}
// Round stamps: the name runs over the top on one circle, the continent under the bottom on another.
export const NAME_RADIUS = 40;
export const CONTINENT_RADIUS = 46.5;
