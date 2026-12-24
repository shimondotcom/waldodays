import { Eye, EyeOff } from 'lucide-react';
import shapes from '@/content/travelShapes.json';
import { cn } from '@/lib/utils';

// Where someone has stayed: a world map and a passport stamp per country, a US
// map and a patch per state. Takes only codes (see src/lib/travelHistory.js);
// names, outlines and continents come from content/travelShapes.json.
//
// Load this with React.lazy: the outlines are most of its size.

const NAMES = { HK: 'Hong Kong', MO: 'Macao', PS: 'Palestine', XK: 'Kosovo', TR: 'Turkey' };
const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
const countryName = (code) => NAMES[code] || regionNames?.of(code) || code;

const INKS = ['text-brand', 'text-indigo-700', 'text-emerald-700', 'text-purple-700', 'text-amber-700', 'text-sky-700', 'text-pink-700'];
const TILTS = [-5, 3, -2, 6, -4, 2, 5, -6, 4];
const PATCHES = ['bg-emerald-700', 'bg-indigo-700', 'bg-brand', 'bg-amber-700', 'bg-sky-700', 'bg-purple-700', 'bg-pink-700'];
// Tints flip to pale in dark mode, so the outline on a patch flips to dark there.

const pick = (list, i) => list[i % list.length];

// Letters shrink to fit, so "United Arab Emirates" stays inside the border.
const fit = (text, width, max) => Math.min(max, width / (text.length * 0.7));

const FRAMES = {
  circle: (inset) => <circle cx="60" cy="60" r={56 - inset} />,
  tall: (inset) => <rect x={8 + inset} y={4 + inset} width={104 - inset * 2} height={112 - inset * 2} rx={12 - inset} />,
  octagon: (inset) => {
    const a = 5 + inset, b = 115 - inset, c = 33 + inset * 0.4, d = 87 - inset * 0.4;
    return <polygon points={`${c},${a} ${d},${a} ${b},${c} ${b},${d} ${d},${b} ${c},${b} ${a},${d} ${a},${c}`} />;
  },
  wide: (inset) => <rect x={3 + inset} y={14 + inset} width={114 - inset * 2} height={92 - inset * 2} rx={5} />,
};
const FRAME_ORDER = ['circle', 'wide', 'octagon', 'tall', 'circle', 'octagon', 'wide', 'tall', 'octagon'];

function Outline({ d, x, y, size, ...props }) {
  return d ? <path d={d} transform={`translate(${x} ${y}) scale(${size / 100})`} fill="currentColor" {...props} /> : null;
}

function Stamp({ code, index }) {
  const frame = pick(FRAME_ORDER, index);
  const name = countryName(code).toUpperCase();
  const continent = (shapes.continent[code] || '').toUpperCase();
  const round = frame === 'circle';
  const letters = { fill: 'currentColor', textAnchor: 'middle', fontWeight: 700 };
  const top = { wide: 32, octagon: 30, tall: 25 }[frame];
  const bottom = { wide: 98, octagon: 99, tall: 106 }[frame];
  const nameWidth = { wide: 98, octagon: 62, tall: 88 }[frame];
  return (
    <svg viewBox="0 0 120 120" className={cn('block w-full overflow-visible', pick(INKS, index))} style={{ transform: `rotate(${pick(TILTS, index)}deg)` }} aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <g strokeWidth="2.6">{FRAMES[frame](0)}</g>
        <g strokeWidth="1" strokeDasharray={frame === 'octagon' ? '3 2.5' : undefined}>{FRAMES[frame](4.5)}</g>
      </g>
      {round ? (
        <>
          <path id={`stamp-top-${code}`} d="M20 60a40 40 0 0 1 80 0" fill="none" />
          <path id={`stamp-bottom-${code}`} d="M13.5 60a46.5 46.5 0 0 0 93 0" fill="none" />
          <text {...letters} fontSize={fit(name, 112, 11.5)} letterSpacing="0.8"><textPath href={`#stamp-top-${code}`} startOffset="50%">{name}</textPath></text>
          <text {...letters} fontSize="6.5" letterSpacing="1.2"><textPath href={`#stamp-bottom-${code}`} startOffset="50%">{continent}</textPath></text>
        </>
      ) : (
        <>
          <text {...letters} x="60" y={top} fontSize={fit(name, nameWidth, 13)} letterSpacing="0.6">{name}</text>
          <text {...letters} x="60" y={bottom} fontSize={fit(continent, frame === 'octagon' ? 45 : 90, 6.5)} letterSpacing="1">{continent}</text>
        </>
      )}
      <Outline d={shapes.countries[code]} x={round ? 36 : 34} y={round ? 35 : 36} size={round ? 48 : 52} opacity="0.85" />
    </svg>
  );
}

function Patch({ code, index }) {
  return (
    <span className={cn('block w-full aspect-square rounded-full p-[5%] shadow-sm', pick(PATCHES, index))} aria-hidden="true">
      <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-white/60 dark:border-gray-50/50">
        <svg viewBox="0 0 100 100" className="w-[62%] text-white dark:text-gray-50"><path d={shapes.states[code].d} fill="currentColor" /></svg>
      </span>
    </span>
  );
}

function PlaceMap({ map, visited, label, dots }) {
  const on = new Set(visited);
  const paths = Object.entries(map);
  return (
    <svg viewBox={label.box} role="img" aria-label={label.text} className="block w-full">
      <g className="fill-gray-200 stroke-surface" strokeWidth={label.line}>
        {paths.filter(([code]) => !on.has(code)).map(([code, d]) => <path key={code} d={d} />)}
        {label.other && <path d={label.other} />}
      </g>
      <g className="fill-brand stroke-surface" strokeWidth={label.line}>
        {paths.filter(([code]) => on.has(code)).map(([code, d]) => <path key={code} d={d} />)}
      </g>
      {dots && visited.filter((code) => dots[code]).map((code) => (
        <circle key={code} cx={dots[code][0]} cy={dots[code][1]} r="5" className="fill-brand stroke-surface" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

// One stamp or patch. While choosing what to hide it's a button that says which it is.
function Place({ name, hidden, onToggle, children }) {
  if (!onToggle) return <li className="hover:scale-105 transition-transform motion-reduce:transition-none">{children}</li>;
  const Icon = hidden ? EyeOff : Eye;
  return (
    <li>
      <button type="button" onClick={onToggle} aria-pressed={!hidden} aria-label={`${name}: ${hidden ? 'hidden' : 'shown'}`} className="relative block w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-surface">
        <span className={cn('block transition-opacity', hidden && 'opacity-25 grayscale')}>{children}</span>
        <span className={cn('absolute -top-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border shadow-sm', hidden ? 'bg-ink text-paper border-ink' : 'bg-surface text-gray-500 border-gray-200')}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}

const byName = (codes, name) => [...codes].sort((a, b) => name(a).localeCompare(name(b)));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Heading({ title, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="font-display text-3xl text-ink">{title}</h2>
      <p className="text-sm text-gray-500 shrink-0">{children}</p>
    </div>
  );
}

const CARD = 'bg-surface rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-8';

/**
 * @param {{countries: string[], states: string[], hidden?: string[], onToggle?: (code: string) => void}} props
 *   With onToggle, each place becomes a show/hide button, and `hidden` ones are faded.
 */
export default function TravelHistory({ countries: countryCodes, states: stateCodes, hidden = [], onToggle }) {
  const countries = byName(countryCodes, countryName);
  const states = byName(stateCodes, (code) => shapes.states[code].name);
  const isHidden = (code) => hidden.includes(code);
  const shownCountries = countries.filter((c) => !isHidden(c));
  const usHidden = isHidden('US');
  const shownStates = usHidden ? [] : states.filter((s) => !isHidden(`US-${s}`));
  const continents = new Set(shownCountries.map((c) => shapes.continent[c]).filter(Boolean)).size;

  return (
    <div className="space-y-5">
      <section className={CARD} aria-label="Countries">
        <Heading title={plural(shownCountries.length, 'country', 'countries')}>{plural(continents, 'continent', 'continents')}</Heading>
        <div className="mt-4 -mx-2 sm:mx-0">
          <PlaceMap
            map={shapes.world.countries}
            visited={shownCountries}
            dots={shapes.world.dots}
            label={{ box: `0 0 ${shapes.world.size.join(' ')}`, line: 0.6, other: shapes.world.other, text: `World map with ${shownCountries.map(countryName).join(', ')} filled in` }}
          />
        </div>
        <ul className="mt-6 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-4 gap-y-5 sm:gap-x-6">
          {countries.map((code, i) => (
            <Place key={code} name={countryName(code)} hidden={isHidden(code)} onToggle={onToggle && (() => onToggle(code))}>
              <Stamp code={code} index={i} />
              <span className="sr-only">{countryName(code)}</span>
            </Place>
          ))}
        </ul>
      </section>

      {states.length > 0 && !usHidden && (
        <section className={CARD} aria-label="US states">
          <Heading title={plural(shownStates.length, 'US state', 'US states')}>
            {shownStates.includes('DC') ? 'counting Washington, DC' : `${50 - shownStates.length} to go`}
          </Heading>
          <div className="mt-4 mx-auto max-w-2xl">
            <PlaceMap
              map={shapes.us.states}
              visited={shownStates}
              label={{ box: `0 0 ${shapes.us.size.join(' ')}`, line: 1.5, text: `US map with ${shownStates.map((s) => shapes.states[s].name).join(', ')} filled in` }}
            />
          </div>
          <ul className="mt-6 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-x-3 gap-y-4 sm:gap-x-5">
            {states.map((code, i) => (
              <Place key={code} name={shapes.states[code].name} hidden={isHidden(`US-${code}`)} onToggle={onToggle && (() => onToggle(`US-${code}`))}>
                <Patch code={code} index={i} />
                <span className="mt-1.5 block text-center text-[11px] leading-tight text-gray-600">{shapes.states[code].name}</span>
              </Place>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
