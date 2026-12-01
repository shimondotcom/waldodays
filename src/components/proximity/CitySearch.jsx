import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Plus, Search } from 'lucide-react';
import { getCities } from '@/proximity/api';
import RequestCityForm from '@/components/proximity/RequestCityForm';
import { cn } from '@/lib/utils';

const norm = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();

// "Type your city": suggests the cities Proximity covers. Anything else can be
// requested (we add cities by hand as requests come in).
export default function CitySearch({ autoFocus = false, size = 'lg' }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [requesting, setRequesting] = useState(null); // city name being requested
  const boxRef = useRef(null);

  useEffect(() => {
    getCities().then(setCities).catch(() => {});
  }, []);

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
      .filter((c) => norm(c.name).includes(q) || norm(c.country).startsWith(q))
      .sort((a, b) => Number(norm(b.name).startsWith(q)) - Number(norm(a.name).startsWith(q)))
      .slice(0, 6)
      .map((c) => ({ type: 'city', key: c.slug, label: c.name, sub: c.country, city: c }));
    const exact = known.some((k) => norm(k.label) === q);
    const request = !exact && query.trim().length >= 2
      ? [{ type: 'request', key: 'request', label: `Request \u201c${query.trim()}\u201d`, sub: 'We add cities as people ask for them' }]
      : [];
    return [...known, ...request];
  }, [query, cities]);

  useEffect(() => setActive(0), [options.length]);

  const go = (option) => {
    setOpen(false);
    if (!option) return;
    if (option.type === 'city') navigate(`/proximity/${option.city.slug}`);
    else setRequesting(query.trim());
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
          go(options[open ? active : 0] || null);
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
            setRequesting(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Type your city: Tel Aviv, Miami, Munich…"
          aria-label="Your city"
          aria-autocomplete="list"
          aria-expanded={open && options.length > 0}
          className={cn('flex-1 min-w-0 bg-transparent text-ink placeholder:text-gray-400 focus:outline-none', big ? 'text-lg' : 'text-[15px]')}
        />
        <button
          type="submit"
          disabled={!query.trim()}
          className={cn(
            'shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white font-medium transition-colors disabled:opacity-60',
            big ? 'h-12 px-6' : 'h-9 px-4 text-sm'
          )}
        >
          <ArrowRight className="w-4 h-4" />
          <span className="hidden sm:inline">Go</span>
        </button>
      </form>

      {requesting && (
        <div className="mt-4 rounded-2xl border border-gray-200 bg-surface p-5">
          <p className="text-[15px] text-ink mb-3">
            Proximity isn't in <strong>{requesting}</strong> yet. Tell us you want it and we'll prioritise it.
          </p>
          <RequestCityForm key={requesting} initialCity={requesting} compact />
        </div>
      )}

      {open && options.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-2 rounded-2xl border border-gray-200 bg-surface shadow-xl overflow-hidden" role="listbox">
          {options.map((o, i) => (
            <li key={o.key} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(o)}
                className={cn('w-full flex items-center gap-3 px-5 py-3 text-left transition-colors', i === active ? 'bg-paper' : '')}
              >
                {o.type === 'city' ? <MapPin className="w-4 h-4 text-brand shrink-0" /> : <Plus className="w-4 h-4 text-gray-400 shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-ink truncate">{o.label}</span>
                  <span className="block text-xs text-gray-500 truncate">{o.sub}</span>
                </span>
                <span className="text-xs text-gray-400 shrink-0">{o.type === 'city' ? 'This week\u2019s guide' : 'Request'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
