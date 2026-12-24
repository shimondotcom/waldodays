// The files the PDF report is drawn with. Loaded only when someone makes a PDF.

const get = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Couldn't load the PDF's fonts. Check your connection and try again.");
  return new Uint8Array(await res.arrayBuffer());
};

// jsPDF takes font files as binary strings.
const getFont = async (file) => {
  const bytes = await get(`/fonts/${file}`);
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return s;
};

export async function loadPdfAssets({ hebrew = false } = {}) {
  const [sans, semibold, serif, hebrewFont, logo, shapes] = await Promise.all([
    getFont('Inter-Regular.ttf'),
    getFont('Inter-SemiBold.ttf'),
    getFont('InstrumentSerif-Regular.ttf'),
    hebrew ? getFont('NotoSansHebrew-Regular.ttf') : null,
    get('/waldo-logo.png'),
    import('@/content/travelShapes.json'),
  ]);
  return {
    fonts: { sans, semibold, serif, ...(hebrewFont && { hebrew: hebrewFont }) },
    logo: { data: logo, ratio: 930 / 283 },
    shapes: shapes.default,
  };
}
