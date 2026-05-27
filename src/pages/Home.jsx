import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Mail, Loader2, CheckCircle, Calendar } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { format, parseISO, differenceInDays } from 'date-fns';

function formatDateRange(start, end) {
  if (!start) return '';
  const s = parseISO(start);
  const e = end ? parseISO(end) : null;
  if (!e) return format(s, 'MMM d, yyyy');
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${format(s, 'MMM d')}–${format(e, 'd, yyyy')}`;
  }
  return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`;
}

function isCurrentLocation(event) {
  const today = new Date().toISOString().slice(0, 10);
  return event.start_date <= today && (!event.end_date || event.end_date >= today);
}

function LocationCard({ event, isCurrent }) {
  const [imgIdx, setImgIdx] = useState(0);
  const images = event.images?.length ? event.images : (event.image_url ? [event.image_url] : []);

  return (
    <div className={`relative bg-white rounded-2xl overflow-hidden shadow-sm border ${isCurrent ? 'border-red-200 ring-2 ring-[#E53935]/20' : 'border-gray-100'}`}>
      {isCurrent && (
        <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5 bg-[#E53935] text-white text-xs font-semibold px-3 py-1 rounded-full shadow">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          Right now
        </div>
      )}

      {images.length > 0 && (
        <div className="relative h-56 md:h-72 bg-gray-100 overflow-hidden">
          <img
            src={images[imgIdx]}
            alt={event.city}
            className="w-full h-full object-cover"
          />
          {images.length > 1 && (
            <div className="absolute bottom-3 right-3 flex gap-1">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setImgIdx(i)}
                  className={`w-2 h-2 rounded-full transition-all ${i === imgIdx ? 'bg-white scale-125' : 'bg-white/60'}`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="p-5">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <h3 className="text-xl font-bold text-gray-900">
              {event.city}{event.country && event.country !== event.city ? `, ${event.country}` : ''}
            </h3>
            <p className="text-sm text-gray-400 flex items-center gap-1 mt-0.5">
              <Calendar className="w-3.5 h-3.5" />
              {formatDateRange(event.start_date, event.end_date)}
            </p>
          </div>
          <span className="text-2xl mt-0.5">
            {event.country_code ? String.fromCodePoint(...[...event.country_code.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '📍'}
          </span>
        </div>
        {event.description && (
          <p className="text-gray-600 text-sm leading-relaxed mt-3 whitespace-pre-line">{event.description}</p>
        )}
      </div>
    </div>
  );
}

function SubscribeForm() {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await base44.functions.invoke('subscribeToUpdates', { email, firstName });
      if (res.data?.error) throw new Error(res.data.error);
      setSubscribed(true);
    } catch (err) {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (subscribed) {
    return (
      <div className="flex flex-col items-center gap-3 text-green-600 py-4">
        <CheckCircle className="w-10 h-10" />
        <p className="text-lg font-medium text-gray-900">You're in!</p>
        <p className="text-sm text-gray-500 text-center">You'll get an email next time Shimon arrives somewhere new.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubscribe} className="flex flex-col gap-3">
      <Input
        type="text"
        placeholder="Your first name (optional)"
        value={firstName}
        onChange={(e) => setFirstName(e.target.value)}
        className="h-11 text-sm"
      />
      <Input
        type="email"
        placeholder="Your email address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        className="h-11 text-sm"
      />
      <Button
        type="submit"
        disabled={isSubmitting || !email.trim()}
        className="bg-[#E53935] hover:bg-[#D32F2F] text-white h-11 text-sm font-medium"
      >
        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Get notified when Shimon moves'}
      </Button>
    </form>
  );
}

export default function Home() {
  const [isReady, setIsReady] = useState(false);
  const [events, setEvents] = useState([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);

  useEffect(() => {
    const init = async () => {
      const isAuth = await base44.auth.isAuthenticated();
      if (isAuth) {
        window.location.href = createPageUrl('Location');
        return;
      }
      setIsReady(true);

      try {
        const res = await base44.functions.invoke('getPublicTimeline', {});
        if (res.data?.events) setEvents(res.data.events);
      } catch (e) {
        // silently fail — page still works without timeline
      } finally {
        setIsLoadingEvents(false);
      }
    };
    init();
  }, []);

  const handleLogin = () => {
    base44.auth.redirectToLogin(new URL(createPageUrl('Location'), window.location.origin).toString());
  };

  if (!isReady) return <div className="min-h-screen bg-stone-50" />;

  const currentEvent = events.find(isCurrentLocation);
  const pastEvents = events.filter(e => !isCurrentLocation(e));

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <img
          src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png"
          alt="Waldo"
          className="h-9"
        />
        <Button variant="ghost" onClick={handleLogin} className="text-gray-400 hover:text-gray-700 text-sm">
          Sign In
        </Button>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-10">

        {/* Personal intro */}
        <div className="mb-10 text-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red-100 to-orange-100 flex items-center justify-center mx-auto mb-4 text-3xl">
            🌍
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">Find Shimon</h1>
          <p className="text-gray-500 max-w-sm mx-auto leading-relaxed">
            Keeping friends and family updated on where I am in the world. Subscribe below and you'll get a short email whenever I move somewhere new.
          </p>
        </div>

        {/* Current location */}
        {isLoadingEvents ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
          </div>
        ) : (
          <>
            {currentEvent && (
              <div className="mb-8">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">Currently</h2>
                <LocationCard event={currentEvent} isCurrent={true} />
              </div>
            )}

            {/* Subscribe box */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-10">
              <h2 className="text-base font-semibold text-gray-900 mb-1">Get updates by email</h2>
              <p className="text-sm text-gray-400 mb-4">No account needed. Just drop your email and I'll keep you posted.</p>
              <SubscribeForm />
            </div>

            {/* Timeline */}
            {pastEvents.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-4">Past travels</h2>
                <div className="space-y-6">
                  {pastEvents.map(event => (
                    <LocationCard key={event.id} event={event} isCurrent={false} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}