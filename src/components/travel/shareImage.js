// The picture behind "Copy image": the map, the count and the stamps (or state
// patches), 1600 x 1200, always in light colors so it looks the same in any feed.
// It gets only the codes on screen, so hidden places are never in it, and it
// carries no name, dates or cities.
import shapes from '@/content/travelShapes.json';
import { CONTINENT_RADIUS, countContinents, NAME_RADIUS, PATCHES, pick, plural, stampFor } from './stampDesign';

const WIDTH = 1600;
const HEIGHT = 1200;
const MARGIN = 80;
const PAPER = '#F7F4EF';
const LAND = '#DED8CD';
const INK = '#1C1917';
const MUTED = '#78716C';
const BRAND = '#E0243A';
const SANS = 'Inter, system-ui, sans-serif';
const SERIF = '"Instrument Serif", Georgia, serif';

const load = (src) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

function drawMap(ctx, { paths, other, size, dots }, on, box) {
  const k = Math.min(box.w / size[0], box.h / size[1]);
  ctx.save();
  ctx.translate(box.x + (box.w - size[0] * k) / 2, box.y + (box.h - size[1] * k) / 2);
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.2 / k;
  const fill = (d, color) => {
    const path = new Path2D(d);
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.stroke(path);
  };
  if (other) fill(other, LAND);
  const entries = Object.entries(paths);
  entries.filter(([code]) => !on.has(code)).forEach(([, d]) => fill(d, LAND));
  entries.filter(([code]) => on.has(code)).forEach(([, d]) => fill(d, BRAND));
  if (dots) {
    ctx.fillStyle = BRAND;
    for (const code of on) {
      if (!dots[code]) continue;
      ctx.beginPath();
      ctx.arc(dots[code][0], dots[code][1], 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Canvas has no text on a curve, so each letter is placed by hand. `radius` 0 is
// a straight line; positive bends over the top, negative under the bottom.
function drawWord(ctx, { text, size, spacing }, y, radius = 0) {
  ctx.font = `700 ${size}px ${SANS}`;
  ctx.textAlign = 'center';
  const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing);
  let at = -widths.reduce((a, b) => a + b, 0) / 2;
  [...text].forEach((ch, i) => {
    const middle = at + widths[i] / 2;
    at += widths[i];
    ctx.save();
    if (radius) {
      ctx.translate(60, 60);
      ctx.rotate(middle / radius);
      ctx.fillText(ch, 0, -radius);
    } else {
      ctx.fillText(ch, 60 + middle, y);
    }
    ctx.restore();
  });
}

function drawStamp(ctx, code, index) {
  const stamp = stampFor(code, index);
  ctx.translate(60, 60);
  ctx.rotate((stamp.tilt * Math.PI) / 180);
  ctx.translate(-60, -60);
  ctx.strokeStyle = stamp.ink.hex;
  ctx.fillStyle = stamp.ink.hex;
  ctx.lineWidth = 2.6;
  ctx.stroke(new Path2D(stamp.border));
  ctx.lineWidth = 1;
  if (stamp.dashed) ctx.setLineDash([3, 2.5]);
  ctx.stroke(new Path2D(stamp.innerBorder));
  ctx.setLineDash([]);
  drawWord(ctx, stamp.name, stamp.name.y, stamp.round ? NAME_RADIUS : 0);
  drawWord(ctx, stamp.continent, stamp.continent.y, stamp.round ? -CONTINENT_RADIUS : 0);
  if (stamp.outline.d) {
    ctx.globalAlpha = 0.85;
    ctx.translate(stamp.outline.x, stamp.outline.y);
    ctx.scale(stamp.outline.size / 100, stamp.outline.size / 100);
    ctx.fill(new Path2D(stamp.outline.d));
  }
}

function drawPatch(ctx, code, index) {
  ctx.fillStyle = pick(PATCHES, index).hex;
  ctx.beginPath();
  ctx.arc(60, 60, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(60, 60, 51, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.translate(28, 28);
  ctx.scale(0.64, 0.64);
  ctx.fill(new Path2D(shapes.states[code].d));
}

// Rows of badges as large as fit in the box, each row centered.
function drawBadges(ctx, codes, draw, box) {
  let best = { cell: 0 };
  for (let columns = 1; columns <= codes.length; columns++) {
    const rows = Math.ceil(codes.length / columns);
    const cell = Math.min(box.w / columns, box.h / rows, 190);
    if (cell > best.cell) best = { cell, columns, rows };
  }
  const { cell, columns, rows } = best;
  const top = box.y + (box.h - rows * cell) / 2;
  codes.forEach((code, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, codes.length - row * columns);
    const k = (cell * 0.88) / 120;
    ctx.save();
    ctx.translate(box.x + (box.w - inRow * cell) / 2 + (i % columns) * cell + cell * 0.06, top + row * cell + cell * 0.06);
    ctx.scale(k, k);
    draw(ctx, code, i);
    ctx.restore();
  });
}

/**
 * @param {'countries' | 'states'} kind
 * @param {string[]} codes the places on screen, in the order shown
 * @returns {Promise<Blob>} a PNG
 */
export async function travelImage(kind, codes) {
  // The page's own fonts; without them (offline) the fallbacks are used.
  const [logo] = await Promise.all([
    load('/waldo-logo.png'),
    document.fonts?.load(`104px ${SERIF}`).catch(() => {}),
    document.fonts?.load(`700 20px ${SANS}`).catch(() => {}),
    document.fonts?.load(`500 30px ${SANS}`).catch(() => {}),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const world = kind === 'countries';
  const inner = WIDTH - MARGIN * 2;
  ctx.fillStyle = INK;
  ctx.font = `104px ${SERIF}`;
  ctx.fillText(world ? plural(codes.length, 'country', 'countries') : plural(codes.length, 'US state', 'US states'), MARGIN, 150);
  if (world) {
    ctx.fillStyle = MUTED;
    ctx.font = `500 30px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(plural(countContinents(codes), 'continent', 'continents'), WIDTH - MARGIN, 146);
  }

  const map = world
    ? { paths: shapes.world.countries, other: shapes.world.other, size: shapes.world.size, dots: shapes.world.dots }
    : { paths: shapes.us.states, size: shapes.us.size };
  drawMap(ctx, map, new Set(codes), { x: MARGIN, y: 190, w: inner, h: 570 });
  drawBadges(ctx, codes, world ? drawStamp : drawPatch, { x: MARGIN, y: 790, w: inner, h: 290 });

  ctx.fillStyle = MUTED;
  ctx.font = `500 30px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText('waldodays.com', WIDTH - MARGIN, 1146);
  if (logo) ctx.drawImage(logo, MARGIN, 1108, (logo.width / logo.height) * 50, 50);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not draw the image'))), 'image/png');
  });
}
