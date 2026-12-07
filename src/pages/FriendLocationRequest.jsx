import React, { useState, useEffect, useRef } from 'react';
import { waldo } from '@/api/waldoClient';
import { MapPin, Loader2, CheckCircle, AlertTriangle, Navigation, Smartphone, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { normalizePlaceCountry } from '../../supabase/functions/_shared/placeCountry.js';

export default function FriendLocationRequest() {
  const [step, setStep] = useState('loading'); // 'loading' | 'entry' | 'confirm' | 'submitting' | 'done' | 'error' | 'invalid'
  const [token, setToken] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [gpsDetecting, setGpsDetecting] = useState(false);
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

  const handleSubmit = async (locationData) => {
    setStep('submitting');
    setSubmitError('');
    const res = await waldo.functions.invoke('submitFriendLocation', {
      token,
      city: locationData.city,
      state: locationData.state || '',
      country: locationData.country,
      country_code: locationData.country_code || '',
      lat: locationData.lat || null,
      lng: locationData.lng || null,
    });
    const data = res.data;
    if (data.error) {
      setSubmitError(data.error);
      setStep('error');
    } else {
      setRequesterName(data.requester_name || requesterName || 'your friend');
      setStep('done');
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

  if (step === 'loading') {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-brand animate-spin mx-auto mb-4" />
        </div>
      </div>
    );
  }

  if (step === 'submitting') {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-brand animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Saving your home base…</p>
        </div>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="bg-surface rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
          <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-9 h-9 text-green-500" />
          </div>
          <h2 className="font-display text-4xl text-ink mb-3">Thanks! 🏡</h2>
          <p className="text-gray-600 text-base leading-relaxed">
            <strong>{requesterName}</strong> now knows where you're based. They'll be able to find you on the map!
          </p>
          <p className="text-sm text-gray-400 mt-4">City-level only. No GPS, no tracking, ever.</p>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-sm text-gray-500 mb-3">Want to know where <em>your</em> friends are based too?</p>
            <a
              href="https://www.waldo.community"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block w-full py-2.5 px-4 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-dark transition-colors"
            >
              See what Waldo does
            </a>
            <p className="text-xs text-gray-300 mt-3">Powered by <a href="https://www.waldo.community" className="underline">Waldo</a></p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="bg-surface rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-gray-500 mb-4 text-sm">{submitError}</p>
          <Button variant="outline" onClick={() => setStep('entry')}>Try again</Button>
        </div>
      </div>
    );
  }

  // GPS detected — confirm it's their actual home base (not a travel location)
  if (step === 'confirm' && detectedLocation) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="bg-surface rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full">
          <div className="text-center mb-7">
            <Logo />
            {requesterName && (
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mt-5 mb-1">From {requesterName}</p>
            )}
            <h1 className="font-display text-4xl leading-tight text-ink mt-1">Where's your home base?</h1>
            <p className="text-sm text-gray-400 mt-2">Help {requesterName || 'your friend'} know where you're based in the world.</p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-xl px-5 py-4 mb-3 flex items-center gap-3">
            <div className="w-10 h-10 bg-red-50 rounded-full flex items-center justify-center flex-shrink-0">
              <MapPin className="w-5 h-5 text-brand" />
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Detected location</p>
              <p className="font-semibold text-gray-900 text-base">{detectedLocation.city}{detectedLocation.state ? `, ${detectedLocation.state}` : ''}</p>
              <p className="text-sm text-gray-500">{detectedLocation.country}</p>
            </div>
          </div>

          {/* Traveling notice */}
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mb-5">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 leading-relaxed">
              <strong>Traveling right now?</strong> This is your current location — not necessarily where you're based. Use the button below to enter your actual home city instead.
            </p>
          </div>

          <Button
            onClick={() => handleSubmit(detectedLocation)}
            className="w-full bg-brand hover:bg-brand-dark h-12 text-base font-semibold"
          >
            <MapPin className="w-4 h-4 mr-2" /> Yes, this is my home base
          </Button>

          <button
            onClick={() => setStep('entry')}
            className="w-full mt-3 text-sm text-gray-500 hover:text-gray-700 flex items-center justify-center gap-1 font-medium"
          >
            I'm traveling — enter my home city instead
          </button>

          <p className="text-center text-xs text-gray-400 mt-4">
            City-level only · No GPS tracking · You can update this anytime
          </p>
        </div>
      </div>
    );
  }

  // Default: manual entry (also shown when GPS unavailable, denied, or user is traveling)
  return (
    <div className="min-h-screen bg-paper flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full">
        <div className="text-center mb-6">
          <Logo />
          {requesterName && (
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mt-5 mb-1">From {requesterName}</p>
          )}
          <h1 className="font-display text-4xl leading-tight text-ink mt-1">Where's your home base?</h1>
          <p className="text-sm text-gray-400 mt-2">Help {requesterName || 'your friend'} know where you're based in the world.</p>
        </div>

        <div className="relative mb-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search your home city…"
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
                  <p className="text-sm font-medium text-gray-900">{loc.city}{loc.state ? `, ${loc.state}` : ''}</p>
                  <p className="text-xs text-gray-400">{loc.country}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <Button
          onClick={() => selectedLocation && handleSubmit(selectedLocation)}
          disabled={!selectedLocation}
          className="w-full bg-brand hover:bg-brand-dark h-12 text-base font-semibold disabled:opacity-40"
        >
          <MapPin className="w-4 h-4 mr-2" /> This is my home base
        </Button>

        {/* GPS option — show if still detecting or detection failed */}
        <button
          onClick={retryGPS}
          disabled={gpsDetecting}
          className="w-full mt-3 text-sm text-gray-400 hover:text-gray-600 flex items-center justify-center gap-1 disabled:opacity-50"
        >
          {gpsDetecting
            ? <><Loader2 className="w-3 h-3 animate-spin" /> Detecting your location…</>
            : <><Navigation className="w-3 h-3" /> Detect my location automatically</>
          }
        </button>

        <p className="text-center text-xs text-gray-400 mt-4">
          City-level only · No GPS tracking · You can update this anytime
        </p>
      </div>
    </div>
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