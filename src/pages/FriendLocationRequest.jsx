import { useState, useEffect, useRef } from 'react';
import { waldo } from '@/api/waldoClient';
import { MapPin, Loader2, CheckCircle, AlertTriangle, Navigation, Search, ArrowLeft, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { normalizePlaceCountry } from '../../supabase/functions/_shared/placeCountry.js';
import { STAYS, untilLabel } from '../../supabase/functions/_shared/whereAreYou.js';
import { onCustomDomain } from '@/lib/customDomain';

// "Where are you?": the page behind the link in the email. Pick your city (or
// let the browser suggest it), then say how long you're there. One answer,
// once: nothing is tracked or updated afterwards.
const placeName = (loc) => `${loc.city}${loc.state ? `, ${loc.state}` : ''}`;

export default function FriendLocationRequest() {
  const [step, setStep] = useState('loading'); // 'loading' | 'entry' | 'confirm' | 'stay' | 'submitting' | 'done' | 'error' | 'invalid'
  const [token, setToken] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [place, setPlace] = useState(null); // the city they picked, before "how long"
  const [answer, setAnswer] = useState(null); // { place, stay, until } once saved
  const hasRequestedGPS = useRef(false);
  const searchTimeout = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    const name = params.get('from');
    if (!t) { setStep('invalid'); return; }
    setToken(t);
    if (name) setRequesterName(decodeURIComponent(name));
    // Go straight to entry, silently try GPS in background
    setStep('entry');
    tryGPSInBackground();
  }, []);

  const reverseGeocode = async (lat, lng) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    const addr = data.address || {};
    return normalizePlaceCountry({
      city: addr.city || addr.town || addr.village || addr.county || '',
      state: addr.state || '',
      country: addr.country || '',
      country_code: (addr.country_code || '').toUpperCase(),
      lat, lng,
    });
  };

  // Silently try GPS in background — if it succeeds, surface the detected location as an option
  const tryGPSInBackground = () => {
    if (hasRequestedGPS.current || !navigator.geolocation) return;
    hasRequestedGPS.current = true;
    setGpsDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const location = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          if (location.city) {
            setDetectedLocation(location);
            setStep('confirm');
          }
        } catch { /* stay on entry */ }
        setGpsDetecting(false);
      },
      () => { setGpsDetecting(false); },
      { timeout: 8000 }
    );
  };

  const retryGPS = () => {
    hasRequestedGPS.current = false;
    setDetectedLocation(null);
    tryGPSInBackground();
  };

  // A city chosen (detected or searched): next, how long they're there.
  const choosePlace = (loc) => {
    setPlace(loc);
    setStep('stay');
  };

  const handleSubmit = async (stay) => {
    setStep('submitting');
    setSubmitError('');
    try {
      const res = await waldo.functions.invoke('submitFriendLocation', {
        token,
        stay,
        city: place.city,
        state: place.state || '',
        country: place.country,
        country_code: place.country_code || '',
        lat: place.lat ?? null,
        lng: place.lng ?? null,
      });
      const data = res.data || {};
      setRequesterName(data.requester_name || requesterName || 'your friend');
      setAnswer({ place, stay, until: data.until || null });
      setStep('done');
    } catch (e) {
      setSubmitError(e.message || 'Please try again.');
      setStep('error');
    }
  };

  const handleSearchChange = (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    setSelectedLocation(null);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!q.trim()) { setSearchResults([]); return; }
    searchTimeout.current = setTimeout(async () => {
      setSearchLoading(true);
      const res = await waldo.functions.invoke('searchLocations', { query: q });
      setSearchResults(res.data?.locations || []);
      setSearchLoading(false);
    }, 350);
  };

  const handleSelectLocation = (loc) => {
    setSelectedLocation(loc);
    setSearchQuery(`${loc.city}${loc.state ? ', ' + loc.state : ''}, ${loc.country}`);
    setSearchResults([]);
  };

  if (step === 'invalid') {
    return <Screen icon={<AlertTriangle className="w-12 h-12 text-amber-400" />} title="Invalid link" subtitle="This link is invalid or has already been used." />;
  }

  if (step === 'loading' || step === 'submitting') {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-brand animate-spin mx-auto mb-4" />
          {step === 'submitting' && <p className="text-gray-600 font-medium">Sending your answer…</p>}
        </div>
      </div>
    );
  }

  const asker = requesterName || 'your friend';

  if (step === 'done' && answer) {
    const lives = answer.stay === 'home';
    const until = untilLabel(answer.until);
    return (
      <Card>
        <div className="text-center">
          <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-9 h-9 text-green-500" />
          </div>
          <h2 className="font-display text-4xl text-ink mb-3">Thanks!</h2>
          <p className="text-gray-600 text-base leading-relaxed">
            <strong>{asker}</strong> now knows {lives ? 'you live in' : "you're in"} <strong>{answer.place.city}</strong>{!lives && until ? ` ${until}` : ''}.
          </p>
          <p className="text-gray-600 text-base leading-relaxed mt-3">
            If they know people or good spots there, they can send them your way.
          </p>
          <p className="text-sm text-gray-500 mt-4 leading-relaxed">
            This was a one-time answer: Waldo doesn't track you, and nothing updates on its own.
            {!lives && ' Once your stay ends, it drops off their map.'}
          </p>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-sm text-gray-500 mb-3">Curious where <em>your</em> people are?</p>
            <a
              href="https://www.waldo.community"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block w-full py-2.5 px-4 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-dark transition-colors"
            >
              See what Waldo does
            </a>
          </div>
        </div>
      </Card>
    );
  }

  if (step === 'error') {
    return (
      <Card>
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-gray-500 mb-4 text-sm">{submitError}</p>
          <Button variant="outline" onClick={() => setStep(place ? 'stay' : 'entry')}>Try again</Button>
        </div>
      </Card>
    );
  }

  // Step 2: how long they're there. Tapping an answer sends it.
  if (step === 'stay' && place) {
    return (
      <Card>
        <button
          onClick={() => setStep(detectedLocation ? 'confirm' : 'entry')}
          className="-mt-2 mb-4 text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" /> Change city
        </button>
        <div className="text-center mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-1 flex items-center justify-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> {placeName(place)}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl leading-tight text-ink">How long are you there?</h1>
          <p className="text-sm text-gray-500 mt-2">A short stay drops off {asker}&rsquo;s map by itself when it ends.</p>
        </div>
        <div className="space-y-2">
          {STAYS.map((s) => (
            <button
              key={s.key}
              onClick={() => handleSubmit(s.key)}
              className={
                s.key === 'home'
                  ? 'w-full h-12 rounded-xl border border-gray-200 bg-surface text-ink font-medium hover:border-brand hover:text-brand flex items-center justify-center gap-2 transition-colors mt-3'
                  : 'w-full h-12 rounded-xl border border-gray-200 bg-surface text-ink font-medium hover:border-brand hover:text-brand transition-colors'
              }
            >
              {s.key === 'home' && <Home className="w-4 h-4" />}
              {s.label}
            </button>
          ))}
        </div>
        <OneTimeNote />
      </Card>
    );
  }

  // Step 1 (detected): the browser found a city; confirm it or pick another.
  if (step === 'confirm' && detectedLocation) {
    return (
      <Card>
        <Intro asker={asker} from={requesterName} />
        <div className="bg-gray-50 border border-gray-200 rounded-xl px-5 py-4 mb-5 flex items-center gap-3">
          <div className="w-10 h-10 bg-red-50 rounded-full flex items-center justify-center flex-shrink-0">
            <MapPin className="w-5 h-5 text-brand" />
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Looks like you&rsquo;re in</p>
            <p className="font-semibold text-gray-900 text-base">{placeName(detectedLocation)}</p>
            <p className="text-sm text-gray-500">{detectedLocation.country}</p>
          </div>
        </div>
        <Button
          onClick={() => choosePlace(detectedLocation)}
          className="w-full bg-brand hover:bg-brand-dark h-12 text-base font-semibold"
        >
          Yes, I&rsquo;m here
        </Button>
        <button
          onClick={() => setStep('entry')}
          className="w-full mt-3 text-sm text-gray-500 hover:text-gray-700 font-medium"
        >
          No, pick another city
        </button>
        <OneTimeNote />
      </Card>
    );
  }

  // Step 1: search for a city (also when location is unavailable or declined).
  return (
    <Card>
      <Intro asker={asker} from={requesterName} />
      <div className="relative mb-5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search for your city…"
            value={searchQuery}
            onChange={handleSearchChange}
            className="h-11 pl-9 pr-4"
            autoFocus
            autoComplete="off"
          />
          {searchLoading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 animate-spin" />
          )}
        </div>
        {searchResults.length > 0 && (
          <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-surface border border-gray-200 rounded-xl shadow-lg overflow-hidden">
            {searchResults.map((loc, i) => (
              <button
                key={i}
                onClick={() => handleSelectLocation(loc)}
                className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-0 transition-colors"
              >
                <p className="text-sm font-medium text-gray-900">{placeName(loc)}</p>
                <p className="text-xs text-gray-400">{loc.country}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <Button
        onClick={() => selectedLocation && choosePlace(selectedLocation)}
        disabled={!selectedLocation}
        className="w-full bg-brand hover:bg-brand-dark h-12 text-base font-semibold disabled:opacity-40"
      >
        Next
      </Button>

      <button
        onClick={retryGPS}
        disabled={gpsDetecting}
        className="w-full mt-3 text-sm text-gray-400 hover:text-gray-600 flex items-center justify-center gap-1 disabled:opacity-50"
      >
        {gpsDetecting
          ? <><Loader2 className="w-3 h-3 animate-spin" /> Finding your city…</>
          : <><Navigation className="w-3 h-3" /> Use my current location</>
        }
      </button>
      <OneTimeNote />
    </Card>
  );
}

function Card({ children }) {
  return (
    <div className="min-h-screen bg-paper flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 max-w-sm w-full">{children}</div>
    </div>
  );
}

function Intro({ asker, from }) {
  return (
    <div className="text-center mb-6">
      {/* On the asker's own domain, the page is theirs ("Powered by Waldo" sits at the bottom). */}
      {!onCustomDomain() && <Logo />}
      {from && (
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mt-5 mb-1">From {from}</p>
      )}
      <h1 className="font-display text-4xl leading-tight text-ink mt-1">Where are you?</h1>
      <p className="text-sm text-gray-500 mt-2">{asker} would love to know where in the world you are, so they can introduce you to people nearby, share tips for the city, or catch up when you&rsquo;re both around.</p>
    </div>
  );
}

// What makes this different from location sharing: one answer, once.
function OneTimeNote() {
  return (
    <p className="text-center text-xs text-gray-400 mt-5 leading-relaxed">
      One answer, one time. Not tracking: your city only, and nothing updates on its own.
    </p>
  );
}

function Logo() {
  return (
    <div className="flex items-center justify-center gap-2">
      <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center">
        <svg width="14" height="18" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 0C7.03 0 3 4.03 3 9c0 6.75 9 17 9 17s9-10.25 9-17c0-4.97-4.03-9-9-9zm0 12.5c-1.93 0-3.5-1.57-3.5-3.5S10.07 5.5 12 5.5s3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5z" fill="white"/>
        </svg>
      </div>
      <span className="text-lg font-extrabold tracking-widest text-gray-900">WALDO</span>
    </div>
  );
}

function Screen({ icon, title, subtitle }) {
  return (
    <div className="min-h-screen bg-paper flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
        <div className="flex justify-center mb-4">{icon}</div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
        <p className="text-gray-500 text-sm">{subtitle}</p>
      </div>
    </div>
  );
}