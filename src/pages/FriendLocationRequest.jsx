import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { MapPin, Loader2, CheckCircle, AlertTriangle, Navigation, Smartphone, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const DURATION_OPTIONS = [
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
];

export default function FriendLocationRequest() {
  const [step, setStep] = useState('loading'); // 'loading' | 'ready' | 'manual' | 'submitting' | 'done' | 'error' | 'invalid'
  const [token, setToken] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [friendName, setFriendName] = useState('');
  const [duration, setDuration] = useState(7);
  const [detectedLocation, setDetectedLocation] = useState(null); // { city, country, state, country_code, lat, lng }
  const [gpsStatus, setGpsStatus] = useState('detecting'); // 'detecting' | 'found' | 'denied' | 'error'
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const hasRequestedGPS = useRef(false);
  const searchTimeout = useRef(null);

  // On mount: parse token + immediately kick off GPS
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    const name = params.get('from'); // requester name passed in URL if available
    if (!t) {
      setStep('invalid');
      return;
    }
    setToken(t);
    if (name) setRequesterName(decodeURIComponent(name));

    // Immediately request GPS — don't wait for user to click
    requestGPS();
  }, []);

  const reverseGeocode = async (lat, lng) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    const addr = data.address || {};
    return {
      city: addr.city || addr.town || addr.village || addr.county || '',
      state: addr.state || '',
      country: addr.country || '',
      country_code: (addr.country_code || '').toUpperCase(),
      lat,
      lng,
    };
  };

  const requestGPS = () => {
    if (hasRequestedGPS.current) return;
    hasRequestedGPS.current = true;
    setGpsStatus('detecting');
    setStep('loading');

    if (!navigator.geolocation) {
      setGpsStatus('denied');
      setStep('manual');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const location = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          if (!location.city) {
            setGpsStatus('error');
            setStep('manual');
            return;
          }
          setDetectedLocation(location);
          setGpsStatus('found');
          setStep('ready');
        } catch {
          setGpsStatus('error');
          setStep('manual');
        }
      },
      () => {
        setGpsStatus('denied');
        setStep('manual');
      },
      { timeout: 10000 }
    );
  };

  const handleSubmit = async (locationData) => {
    setStep('submitting');
    setSubmitError('');
    const res = await base44.functions.invoke('submitFriendLocation', {
      token,
      city: locationData.city,
      state: locationData.state || '',
      country: locationData.country,
      country_code: locationData.country_code || '',
      lat: locationData.lat || null,
      lng: locationData.lng || null,
      duration_days: duration,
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
      const res = await base44.functions.invoke('searchLocations', { query: q });
      setSearchResults(res.data?.locations || []);
      setSearchLoading(false);
    }, 350);
  };

  const handleSelectLocation = (loc) => {
    setSelectedLocation(loc);
    setSearchQuery(`${loc.city}${loc.state ? ', ' + loc.state : ''}, ${loc.country}`);
    setSearchResults([]);
  };

  // ── Screens ──────────────────────────────────────────────────────────

  if (step === 'invalid') {
    return <Screen icon={<AlertTriangle className="w-12 h-12 text-amber-400" />} title="Invalid link" subtitle="This link is invalid or has already been used." />;
  }

  if (step === 'submitting') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-[#E53935] animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Sharing your location…</p>
        </div>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
          <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-9 h-9 text-green-500" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Done! 🎉</h2>
          <p className="text-gray-600 text-base leading-relaxed">
            <strong>{requesterName}</strong> can now see your city for the next <strong>{duration} {duration === 1 ? 'day' : 'days'}</strong>.
          </p>
          <p className="text-sm text-gray-400 mt-4">Your location is automatically removed after that. No tracking, ever.</p>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-sm text-gray-500 mb-3">Want to track where <em>your</em> friends are too?</p>
            <a
              href="https://www.waldo.community"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block w-full py-2.5 px-4 rounded-xl bg-[#E53935] text-white text-sm font-semibold hover:bg-[#D32F2F] transition-colors"
            >
              Join Waldo — it's free to try
            </a>
            <p className="text-xs text-gray-300 mt-3">Powered by <a href="https://www.waldo.community" className="underline">Waldo</a></p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-gray-500 mb-4 text-sm">{submitError}</p>
          <Button variant="outline" onClick={() => { hasRequestedGPS.current = false; setStep('loading'); requestGPS(); }}>Try again</Button>
        </div>
      </div>
    );
  }

  // ── Loading (GPS in progress) ──────────────────────────────────────
  if (step === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
          <Logo />
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-5 mt-6">
            <Loader2 className="w-8 h-8 text-[#E53935] animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Detecting your city…</h2>
          <p className="text-gray-400 text-sm">Please allow location access when prompted</p>
        </div>
      </div>
    );
  }

  // ── Main: GPS found → confirm ──────────────────────────────────────
  if (step === 'ready' && detectedLocation) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full">
          <div className="text-center mb-7">
            <Logo />
            {requesterName && (
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mt-5 mb-1">From {requesterName}</p>
            )}
            <h1 className="text-2xl font-bold text-gray-900 mt-1">Share your city</h1>
          </div>

          {/* Detected city card */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl px-5 py-4 mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-red-50 rounded-full flex items-center justify-center flex-shrink-0">
              <MapPin className="w-5 h-5 text-[#E53935]" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-base">{detectedLocation.city}</p>
              <p className="text-sm text-gray-500">{detectedLocation.country}</p>
            </div>
            <button
              onClick={() => setStep('manual')}
              className="ml-auto text-xs text-gray-400 underline underline-offset-2 hover:text-gray-600"
            >
              Change
            </button>
          </div>

          {/* Duration */}
          <p className="text-sm font-semibold text-gray-700 mb-2">Share for how long?</p>
          <div className="grid grid-cols-3 gap-2 mb-6">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                onClick={() => setDuration(opt.days)}
                className={`rounded-lg border py-3 text-sm font-medium transition-all ${
                  duration === opt.days
                    ? 'border-[#E53935] bg-red-50 text-[#E53935]'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            onClick={() => handleSubmit(detectedLocation)}
            className="w-full bg-[#E53935] hover:bg-[#D32F2F] h-12 text-base font-semibold"
          >
            <MapPin className="w-4 h-4 mr-2" /> Share My City
          </Button>

          <p className="text-center text-xs text-gray-400 mt-4">
            City-level only · Auto-expires · No tracking
          </p>
        </div>
      </div>
    );
  }

  // ── Manual entry ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full">
        <div className="text-center mb-6">
          <Logo />
          {requesterName && (
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mt-5 mb-1">From {requesterName}</p>
          )}
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Share your city</h1>
        </div>

        {/* Mobile tip banner */}
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mb-5">
          <Smartphone className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Best on mobile.</strong> For automatic detection, open this link on your phone. Or just search for your city below.
          </p>
        </div>

        {/* City search */}
        <div className="relative mb-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search your city…"
              value={searchQuery}
              onChange={handleSearchChange}
              className="h-11 pl-9 pr-4"
              autoComplete="off"
            />
            {searchLoading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 animate-spin" />
            )}
          </div>
          {searchResults.length > 0 && (
            <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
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

        {/* Duration */}
        <p className="text-sm font-semibold text-gray-700 mb-2">Share for how long?</p>
        <div className="grid grid-cols-3 gap-2 mb-6">
          {DURATION_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              onClick={() => setDuration(opt.days)}
              className={`rounded-lg border py-3 text-sm font-medium transition-all ${
                duration === opt.days
                  ? 'border-[#E53935] bg-red-50 text-[#E53935]'
                  : 'border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <Button
          onClick={() => selectedLocation && handleSubmit(selectedLocation)}
          disabled={!selectedLocation}
          className="w-full bg-[#E53935] hover:bg-[#D32F2F] h-12 text-base font-semibold disabled:opacity-40"
        >
          <MapPin className="w-4 h-4 mr-2" /> Share My City
        </Button>

        <button
          onClick={() => { hasRequestedGPS.current = false; requestGPS(); }}
          className="w-full mt-3 text-sm text-gray-400 hover:text-gray-600 flex items-center justify-center gap-1"
        >
          <Navigation className="w-3 h-3" />
          Try auto-detect instead
        </button>

        <p className="text-center text-xs text-gray-400 mt-4">
          City-level only · Auto-expires · No tracking
        </p>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <div className="flex items-center justify-center gap-2">
      <div className="w-8 h-8 bg-[#E53935] rounded-lg flex items-center justify-center">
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
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-sm w-full text-center">
        <div className="flex justify-center mb-4">{icon}</div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
        <p className="text-gray-500 text-sm">{subtitle}</p>
      </div>
    </div>
  );
}