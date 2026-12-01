import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, MapPin, Search, Sparkles } from 'lucide-react';
import { getCities, requestCity, searchPlaces } from '@/proximity/api';
import { cn } from '@/lib/utils';

const norm = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
const placeLabel = (p) => [p.city, p.country_code === 'US' ? p.state : null, p.country].filter(Boolean).join(', ');

// "Type your city": suggests cities that already have a guide, then any other
// place (Mapbox, via searchLocations). Picking a new place asks the server to
// create the city and start writing its first issue.
export default function CitySearch({ autoFocus = false, size = 'lg' }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState([]);
  const [places, setPlaces] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    getCities().then(setCities).catch(() => {});
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setPlaces([]);
      return undefined;
    }
    let live = true;
    const t = setTimeout(() => {
      searchPlaces(q).then((r) => live && setPlaces(r)).catch(() => live && setPlaces([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);

  useEffect(() => {
    const close = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const options = useMemo(() => {
    const q = norm(query);
    if (!q) return [];
    const known = cities
      .filter((c) => norm(c.name).startsWith(q) || norm(c.name).includes(q))
      .slice(0, 5)
      .map((c) => ({ type: 'city', key: c.slug, label: c.name, sub: c.country, city: c }));
    const knownNames = new Set(known.map((k) => norm(k.label)));
    const fresh = places
      .filter((p) => !knownNames.has(norm(p.city)))
      .slice(0, 4)
      .map((p) => ({ type: 'place', key: `${p.city}-${p.lat}-${p.lng}`, label: p.city, sub: [p.state, p.country].filter(Boolean).join(', '), query: placeLabel(p) }));
    return [...known, ...fresh];
  }, [query, cities, places]);

  useEffect(() => setActive(0), [options.length]);

  const go = async (option) => {
    setError('');
    setOpen(false);
    if (option?.type === 'city') {
      navigate(`/proximity/${option.city.slug}`);
      return;
    }
    const q = option?.query || query.trim();
    if (q.length < 2) return;
    setBusy(option?.label || q);
    try {
      const { slug } = await requestCity(q);
      navigate(`/proximity/${slug}`);
    } catch (err) {
      setError(err?.response?.data?.error || "We couldn't set up that city. Please try again.");
    } finally {
      setBusy('');
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const big = size === 'lg';
  return (
    <div ref={boxRef} className="relative w-full max-w-xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(open && options[active] ? options[active] : options.find((o) => o.type === 'city' && norm(o.label) === norm(query)) || null);
        }}
        className={cn(
          'flex items-center gap-2 rounded-full border border-gray-300 bg-surface shadow-[0_12px_40px_-24px_rgba(28,25,23,0.45)] focus-within:border-ink transition-colors',
          big ? 'h-16 pl-6 pr-2' : 'h-12 pl-4 pr-1.5'
        )}
        role="search"
      >
        <Search className="w-5 h-5 text-gray-400 shrink-0" aria-hidden="true" />
        <input
          type="text"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Type your city: Tel Aviv, Miami, Munich…"
          aria-label="Your city"
          aria-autocomplete="list"
          aria-expanded={open && options.length > 0}
          className={cn('flex-1 min-w-0 bg-transparent text-ink placeholder:text-gray-400 focus:outline-none', big ? 'text-lg' : 'text-[15px]')}
          disabled={!!busy}
        />
        <button
          type="submit"
          disabled={!!busy || !query.trim()}
          className={cn(
            'shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white font-medium transition-colors disabled:opacity-60',
            big ? 'h-12 px-6' : 'h-9 px-4 text-sm'
          )}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
          <span className="hidden sm:inline">{busy ? 'One sec' : 'Go'}</span>
        </button>
      </form>

      {busy && <p className="mt-3 text-sm text-gray-500 pl-6">Setting up Proximity {busy}…</p>}
      {error && <p className="mt-3 text-sm text-red-600 pl-6" role="alert">{error}</p>}

      {open && options.length > 0 && !busy && (
        <ul className="absolute z-30 left-0 right-0 mt-2 rounded-2xl border border-gray-200 bg-surface shadow-xl overflow-hidden" role="listbox">
          {options.map((o, i) => (
            <li key={o.key} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(o)}
                className={cn('w-full flex items-center gap-3 px-5 py-3 text-left transition-colors', i === active ? 'bg-paper' : '')}
              >
                {o.type === 'city' ? <MapPin className="w-4 h-4 text-brand shrink-0" /> : <Sparkles className="w-4 h-4 text-gray-400 shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-ink truncate">{o.label}</span>
                  <span className="block text-xs text-gray-500 truncate">{o.sub}</span>
                </span>
                <span className="text-xs text-gray-400 shrink-0">{o.type === 'city' ? 'This week’s guide' : 'Write my guide'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
