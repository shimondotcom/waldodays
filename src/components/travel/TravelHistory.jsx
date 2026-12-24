import { Eye, EyeOff } from 'lucide-react';
import shapes from '@/content/travelShapes.json';
import { cn } from '@/lib/utils';
import ShareImageButton from './ShareImageButton';
import { byName, CONTINENT_RADIUS, countContinents, countOf, countryName, NAME_RADIUS, PATCHES, pick, stampFor, stateName } from './stampDesign';
import { t } from '@/lib/i18n';

// Where someone has stayed: a world map and a passport stamp per country, a US
// map and a patch per state. Takes only codes (see src/lib/travelHistory.js);
// names, outlines and continents come from content/travelShapes.json.
//
// Load this with React.lazy: the outlines are most of its size.

function Stamp({ code, index }) {
  const { ink, tilt, round, border, innerBorder, dashed, name, continent, outline } = stampFor(code, index);
  const letters = { fill: 'currentColor', textAnchor: 'middle', fontWeight: 700 };
  const word = ({ size, spacing }) => ({ ...letters, fontSize: size, letterSpacing: spacing });
  return (
    <svg viewBox="0 0 120 120" className={cn('block w-full overflow-visible', ink.text)} style={{ transform: `rotate(${tilt}deg)` }} aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <path d={border} strokeWidth="2.6" />
        <path d={innerBorder} strokeWidth="1" strokeDasharray={dashed ? '3 2.5' : undefined} />
      </g>
      {round ? (
        <>
          <path id={`stamp-top-${code}`} d={`M${60 - NAME_RADIUS} 60a${NAME_RADIUS} ${NAME_RADIUS} 0 0 1 ${NAME_RADIUS * 2} 0`} fill="none" />
          <path id={`stamp-bottom-${code}`} d={`M${60 - CONTINENT_RADIUS} 60a${CONTINENT_RADIUS} ${CONTINENT_RADIUS} 0 0 0 ${CONTINENT_RADIUS * 2} 0`} fill="none" />
          <text {...word(name)}><textPath href={`#stamp-top-${code}`} startOffset="50%">{name.text}</textPath></text>
          <text {...word(continent)}><textPath href={`#stamp-bottom-${code}`} startOffset="50%">{continent.text}</textPath></text>
        </>
      ) : (
        <>
          <text {...word(name)} x="60" y={name.y}>{name.text}</text>
          <text {...word(continent)} x="60" y={continent.y}>{continent.text}</text>
        </>
      )}
      {outline.d && <path d={outline.d} transform={`translate(${outline.x} ${outline.y}) scale(${outline.size / 100})`} fill="currentColor" opacity="0.85" />}
    </svg>
  );
}

function Patch({ code, index }) {
  return (
    <span className={cn('block w-full aspect-square rounded-full p-[5%] shadow-sm', pick(PATCHES, index).bg)} aria-hidden="true">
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
      <button type="button" onClick={onToggle} aria-pressed={!hidden} aria-label={`${name}: ${hidden ? t('hidden') : t('shown')}`} className="relative block w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-surface">
        <span className={cn('block transition-opacity', hidden && 'opacity-25 grayscale')}>{children}</span>
        <span className={cn('absolute -top-1 -end-1 flex h-7 w-7 items-center justify-center rounded-full border shadow-sm', hidden ? 'bg-ink text-paper border-ink' : 'bg-surface text-gray-500 border-gray-200')}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}

function Heading({ title, note, children }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h2 className="font-display text-3xl text-ink">{title}</h2>
        <p className="text-sm text-gray-500">{note}</p>
      </div>
      {children}
    </div>
  );
}

const CARD = 'bg-surface rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-8';

/**
 * @param {{countries: string[], states: string[], hidden?: string[], canShare?: boolean, onToggle?: (code: string) => void}} props
 *   With canShare, each map gets a button that copies it as a picture.
 *   With onToggle, each place becomes a show/hide button, and `hidden` ones are faded.
 */
export default function TravelHistory({ countries: countryCodes, states: stateCodes, hidden = [], canShare = false, onToggle }) {
  const countries = byName(countryCodes, countryName);
  const states = byName(stateCodes, stateName);
  const isHidden = (code) => hidden.includes(code);
  const shownCountries = countries.filter((c) => !isHidden(c));
  const usHidden = isHidden('US');
  const shownStates = usHidden ? [] : states.filter((s) => !isHidden(`US-${s}`));

  return (
    <div className="space-y-5">
      <section className={CARD} aria-label={t('Countries')}>
        <Heading title={countOf.countries(shownCountries.length)} note={countOf.continents(countContinents(shownCountries))}>
          {canShare && shownCountries.length > 0 && <ShareImageButton kind="countries" codes={shownCountries} />}
        </Heading>
        <div className="mt-4 -mx-2 sm:mx-0">
          <PlaceMap
            map={shapes.world.countries}
            visited={shownCountries}
            dots={shapes.world.dots}
            label={{ box: `0 0 ${shapes.world.size.join(' ')}`, line: 0.6, other: shapes.world.other, text: t('World map with {places} filled in', { places: shownCountries.map(countryName).join(', ') }) }}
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
        <section className={CARD} aria-label={t('US states')}>
          <Heading
            title={countOf.states(shownStates.length)}
            note={shownStates.includes('DC') ? t('counting Washington, DC') : t('{n} to go', { n: 50 - shownStates.length })}
          >
            {canShare && shownStates.length > 0 && <ShareImageButton kind="states" codes={shownStates} />}
          </Heading>
          <div className="mt-4 mx-auto max-w-2xl">
            <PlaceMap
              map={shapes.us.states}
              visited={shownStates}
              label={{ box: `0 0 ${shapes.us.size.join(' ')}`, line: 1.5, text: t('US map with {places} filled in', { places: shownStates.map(stateName).join(', ') }) }}
            />
          </div>
          <ul className="mt-6 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-x-3 gap-y-4 sm:gap-x-5">
            {states.map((code, i) => (
              <Place key={code} name={stateName(code)} hidden={isHidden(`US-${code}`)} onToggle={onToggle && (() => onToggle(`US-${code}`))}>
                <Patch code={code} index={i} />
                <span className="mt-1.5 block text-center text-[11px] leading-tight text-gray-600">{stateName(code)}</span>
              </Place>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
