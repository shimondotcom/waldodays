// Draws the app icon and splash sources into assets/ from the Waldo mark, then
// `npx @capacitor/assets generate` (see docs/native-app.md) makes every iOS and
// Android size from them. Run: node scripts/app-icons.cjs (needs Playwright).
const { chromium } = require('playwright');
const RED = '#F62F42', PAPER = '#F7F4EF', DARK = '#1C1917';
// The Waldo mark, measured from public/icon-512.png: pointy-top hexagon
// (circumradius 228 on 512), pin head r 59 centred 78 above the hex centre,
// stem 16 wide down to 136.5 below. Drawn here at circumradius R around (cx, cy).
function mark(cx, cy, R) {
  const s = R / 228;
  const pts = [...Array(6)].map((_, i) => {
    const a = Math.PI / 180 * (60 * i - 90);
    return `${(cx + R * Math.cos(a)).toFixed(2)},${(cy + R * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
  const headY = cy - 78 * s, r = 59 * s, sw = 16 * s, stemEnd = cy + 136.5 * s;
  return `<polygon points="${pts}" fill="${RED}"/>
  <circle cx="${cx}" cy="${headY}" r="${r}" fill="#fff"/>
  <rect x="${cx - sw / 2}" y="${headY}" width="${sw}" height="${stemEnd - headY}" fill="#fff"/>`;
}
const svg = (size, bg, R) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}${R ? mark(size / 2, size / 2, R) : ''}</svg>`;
const out = require('path').join(__dirname, '..', 'assets') + '/';
const files = [
  ['icon-only.png', 1024, PAPER, 380],        // iOS / store icon: full-bleed, no transparency
  ['icon-foreground.png', 1024, null, 345],   // Android adaptive foreground: inside the safe zone
  ['icon-background.png', 1024, PAPER, 0],
  ['splash.png', 2732, PAPER, 300],
  ['splash-dark.png', 2732, DARK, 300],
];
(async () => {
  const b = await chromium.launch();
  for (const [name, size, bg, R] of files) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg(size, bg, R)}</body></html>`);
    await p.screenshot({ path: out + name, omitBackground: !bg, clip: { x: 0, y: 0, width: size, height: size } });
    await p.close();
  }
  await b.close();
})();
