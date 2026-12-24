// Draws src/content/travelShapes.json: the world and US maps and the outline of
// each country and state, for the travel history on a profile. The file is
// committed, so this only needs running again to change how the shapes look:
//
//   npm i --no-save world-atlas us-atlas topojson-client topojson-simplify d3-geo countries-list i18n-iso-countries
//   node scripts/travel-shapes.mjs
//
// Borders are Natural Earth's (world) and the US Census Bureau's (states), both
// public domain. Everything is rounded to whole units to keep the file small.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoDistance, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import { presimplify, quantile, simplify } from 'topojson-simplify';
import { continents, countries } from 'countries-list';
import iso from 'i18n-iso-countries';

const require = createRequire(import.meta.url);
const coarse = (topology, p) => { const t = presimplify(topology); return simplify(t, quantile(t, p)); };

const STATE_CODES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL',
  Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE',
  Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC',
  'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI',
  'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA',
  Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
};

// An SVG path in whole units: points that round to the same spot are dropped,
// and so are rings that shrink to nothing.
function compact(d) {
  return (d || '').split('M').filter(Boolean).map((ring) => {
    const points = ring.replace('Z', '').split('L').map((p) => p.split(',').map(Math.round));
    const kept = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
    if (kept.length < 3) return '';
    let [x, y] = kept[0];
    const steps = kept.slice(1).map((p) => { const s = `${p[0] - x} ${p[1] - y}`; [x, y] = p; return s; });
    return `M${kept[0].join(' ')}l${steps.join(' ')}z`.replace(/ -/g, '-');
  }).join('');
}

// The part of a country people recognize: its largest piece and the big pieces
// near it (so France without Guiana, the United States without Alaska).
function mainland(f, code) {
  if (f.geometry.type !== 'MultiPolygon') return f;
  const parts = f.geometry.coordinates
    .map((coordinates) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates } }))
    .sort((a, b) => geoArea(b) - geoArea(a));
  const center = geoCentroid(parts[0]);
  const reach = Math.max(...parts[0].geometry.coordinates[0].map((p) => geoDistance(center, p)));
  const near = parts.filter((p, i) => !i || (geoArea(p) > geoArea(parts[0]) * 0.004
    && geoDistance(center, geoCentroid(p)) < reach * (code === 'US' ? 1 : 2)));
  return { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: near.map((p) => p.geometry.coordinates) } };
}

const box = (projection, f) => compact(geoPath(projection)(f));

// Countries: outline in a 100 x 100 box, drawn as if looking straight down at it.
const code2 = (f) => (f.properties.name === 'Kosovo' ? 'XK' : iso.numericToAlpha2(f.id));
const world50 = coarse(require('world-atlas/countries-50m.json'), 0.35);
const shapes = {};
for (const f of feature(world50, world50.objects.countries).features) {
  const code = code2(f);
  if (!code || shapes[code]) continue;
  const land = mainland(f, code);
  const [lng, lat] = geoCentroid(land);
  const d = box(geoAzimuthalEqualArea().rotate([-lng, -lat]).fitExtent([[2, 2], [98, 98]], land), land);
  if (d) shapes[code] = d;
}

// The world map. Places too small to see also get a dot.
const world110 = require('world-atlas/countries-110m.json');
const WORLD = [1000, 480];
const all = feature(world110, world110.objects.countries).features.filter((f) => f.properties.name !== 'Antarctica');
const projection = geoNaturalEarth1().fitExtent([[2, 2], [WORLD[0] - 2, WORLD[1] - 2]], { type: 'FeatureCollection', features: all });
const world = {};
let other = '';
for (const f of all) {
  const d = box(projection, f);
  const code = code2(f);
  if (code) world[code] = d; else other += d;
}
const dots = {};
const flat = geoPath(projection);
for (const f of feature(world50, world50.objects.countries).features) {
  const code = code2(f);
  if (!code || dots[code] || code === 'AQ' || flat.area(f) > 60) continue;
  dots[code] = flat.centroid(f).map(Math.round);
}

// US states: already laid out flat, with Alaska and Hawaii tucked in.
const us = coarse(require('us-atlas/states-albers-10m.json'), 0.9);
const states = {};
const usMap = {};
for (const f of feature(us, us.objects.states).features) {
  const code = STATE_CODES[f.properties.name];
  if (!code) continue;
  usMap[code] = compact(geoPath()(f));
  const [[x0, y0], [x1, y1]] = geoPath().bounds(f);
  const k = 96 / Math.max(x1 - x0, y1 - y0);
  const dx = (100 - (x1 - x0) * k) / 2 - x0 * k;
  const dy = (100 - (y1 - y0) * k) / 2 - y0 * k;
  const sized = geoPath()(f).replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${x * k + dx},${y * k + dy}`);
  states[code] = { name: f.properties.name, d: compact(sized) };
}

const continent = Object.fromEntries(Object.entries(countries).map(([code, c]) => [code, continents[c.continent]]));

const out = new URL('../src/content/travelShapes.json', import.meta.url);
writeFileSync(out, `${JSON.stringify({ world: { size: WORLD, countries: world, other, dots }, us: { size: [975, 610], states: usMap }, countries: shapes, states, continent })}\n`);
