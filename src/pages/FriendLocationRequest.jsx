import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { MapPin, Loader2, CheckCircle, AlertTriangle, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const DURATION_OPTIONS = [
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
];

export default function FriendLocationRequest() {
  const [step, setStep] = useState('choice'); // 'choice' | 'manual' | 'submitting' | 'done' | 'error' | 'invalid'
  const [token, setToken] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [duration, setDuration] = useState(7);
  const [manualCity, setManualCity] = useState('');
  const [manualCountry, setManualCountry] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    if (!t) {
      setStep('invalid');
    } else {
      setToken(t);
    }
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
      lng
    };
  };

  const handleGPS = () => {
    setGpsLoading(true);
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Your browser does not support location access.');
      setGpsLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const location = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          if (!location.city) {
            setGpsError('Could not determine your city. Please enter it manually.');
            setGpsLoading(false);
            return;
          }
          await submit(location);
        } catch (e) {
          setGpsError('Failed to look up your city. Please enter it manually.');
          setGpsLoading(false);
        }
      },
      (err) => {
        setGpsError('Location access was denied. Please enter your city manually.');
        setGpsLoading(false);
      },
      { timeout: 10000 }
    );
  };

  const handleManualSubmit = async () => {
    if (!manualCity || !manualCountry) return;
    await submit({ city: manualCity, country: manualCountry, state: '', country_code: '', lat: null, lng: null });
  };

  const submit = async (locationData) => {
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
      duration_days: duration
    });
    const data = res.data;
    if (data.error) {
      setSubmitError(data.error);
      setStep('error');
    } else {
      setRequesterName(data.requester_name || 'your friend');
      setStep('done');
    }
  };

  if (step === 'invalid') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md w-full text-center">
          <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Invalid Link</h2>
          <p className="text-gray-500">This link is invalid or has expired.</p>
        </div>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md w-full text-center">
          <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Location shared!</h2>
          <p className="text-gray-600 text-base">
            <strong>{requesterName}</strong> can now see your city for the next <strong>{duration} days</strong>.
            <br /><br />
            After that, your location is automatically removed. No tracking, ever.
          </p>
          <div className="mt-6 text-sm text-gray-400">Powered by <a href="https://www.waldo.community" className="underline">Waldo</a></div>
        </div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md w-full text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-gray-500 mb-4">{submitError}</p>
          <Button variant="outline" onClick={() => setStep('choice')}>Try again</Button>
        </div>
      </div>
    );
  }

  if (step === 'submitting') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-[#E53935] animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Sharing your location…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <img
            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png"
            alt="Waldo"
            className="h-10 mx-auto mb-6"
          />
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <MapPin className="w-7 h-7 text-[#E53935]" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Share your city</h1>
          <p className="text-gray-500 text-sm leading-relaxed">
            A friend wants to know roughly where you are. We only capture your <strong>city</strong> — no GPS tracking, no persistent data.
          </p>
        </div>

        {/* Privacy assurance */}
        <div className="bg-green-50 border border-green-100 rounded-xl p-4 mb-6 text-sm text-green-800">
          <p className="font-semibold mb-1">🔒 Privacy first</p>
          <ul className="space-y-1 text-green-700 text-xs">
            <li>✓ Only your city is shared — never your exact address</li>
            <li>✓ One-time share, not continuous GPS tracking</li>
            <li>✓ Automatically expires after the period you choose</li>
          </ul>
        </div>

        {/* Duration selection */}
        <div className="mb-6">
          <p className="text-sm font-semibold text-gray-700 mb-3">How long should we share your location?</p>
          <div className="grid grid-cols-3 gap-2">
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
        </div>

        {step === 'choice' && (
          <div className="space-y-3">
            <Button
              onClick={handleGPS}
              disabled={gpsLoading}
              className="w-full bg-[#E53935] hover:bg-[#D32F2F] h-12 text-base"
            >
              {gpsLoading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Detecting location…</>
              ) : (
                <><Navigation className="w-4 h-4 mr-2" /> Use my device's location</>
              )}
            </Button>
            {gpsError && <p className="text-xs text-red-500 text-center">{gpsError}</p>}
            <Button
              variant="outline"
              onClick={() => setStep('manual')}
              className="w-full h-12 text-base"
            >
              Enter city manually
            </Button>
          </div>
        )}

        {step === 'manual' && (
          <div className="space-y-3">
            <Input
              placeholder="City (e.g. New York)"
              value={manualCity}
              onChange={(e) => setManualCity(e.target.value)}
              className="h-11"
            />
            <Input
              placeholder="Country (e.g. United States)"
              value={manualCountry}
              onChange={(e) => setManualCountry(e.target.value)}
              className="h-11"
            />
            <Button
              onClick={handleManualSubmit}
              disabled={!manualCity || !manualCountry}
              className="w-full bg-[#E53935] hover:bg-[#D32F2F] h-12 text-base"
            >
              <MapPin className="w-4 h-4 mr-2" /> Share my location
            </Button>
            <Button variant="ghost" onClick={() => setStep('choice')} className="w-full text-sm text-gray-500">
              ← Back
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}