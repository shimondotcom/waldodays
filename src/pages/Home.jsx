import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Bell, Calculator } from 'lucide-react';
import { Button } from "@/components/ui/button";

const HERO_IMAGES = [
  {
    url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=1600&q=80',
    caption: 'Tel Aviv Beach, Israel'
  },
  {
    url: 'https://images.unsplash.com/photo-1499678329028-101435549a4e?w=1600&q=80',
    caption: 'Santorini, Greece'
  },
  {
    url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1600&q=80',
    caption: 'Swiss Alps'
  },
  {
    url: 'https://images.unsplash.com/photo-1534430480872-3498386e7856?w=1600&q=80',
    caption: 'New York City, USA'
  },
  {
    url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1600&q=80',
    caption: 'London, UK'
  },
];

export default function Home() {
  const [isReady, setIsReady] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    base44.auth.isAuthenticated().then((isAuth) => {
      if (isAuth) {
        window.location.href = createPageUrl('Location');
      } else {
        setIsReady(true);
      }
    });
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex(i => (i + 1) % HERO_IMAGES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleLogin = () => {
    base44.auth.redirectToLogin(new URL(createPageUrl('Location'), window.location.origin).toString());
  };

  if (!isReady) return <div className="min-h-screen bg-white" />;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <img
          src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png"
          alt="Waldo"
          className="h-10"
        />
        <Button variant="ghost" onClick={handleLogin} className="text-gray-500 hover:text-gray-800 text-sm">
          Sign In
        </Button>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col">
        {/* Hero Image Section */}
        <div className="relative w-full h-[60vh] min-h-[380px] overflow-hidden">
          {HERO_IMAGES.map((img, i) => (
            <div
              key={img.url}
              className="absolute inset-0 transition-opacity duration-1000"
              style={{ opacity: i === heroIndex ? 1 : 0 }}
            >
              <img
                src={img.url}
                alt={img.caption}
                className="w-full h-full object-cover"
              />
            </div>
          ))}
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-black/60" />

          {/* Hero text on top of image */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mb-5 border border-white/30">
              <MapPin className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight drop-shadow-md">
              Keep your people in the loop.
            </h1>
            <p className="text-base md:text-lg text-white/85 max-w-md mx-auto mb-8 leading-relaxed drop-shadow">
              Waldo lets you log where you are in the world and automatically notify your friends and family whenever you move somewhere new.
            </p>
            <Button
              onClick={handleLogin}
              className="bg-[#E53935] hover:bg-[#D32F2F] text-white h-12 px-8 text-base font-medium rounded-xl shadow-lg"
            >
              Get started
            </Button>
          </div>

          {/* Dot indicators */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
            {HERO_IMAGES.map((_, i) => (
              <button
                key={i}
                onClick={() => setHeroIndex(i)}
                className={`w-1.5 h-1.5 rounded-full transition-all ${i === heroIndex ? 'bg-white w-4' : 'bg-white/50'}`}
              />
            ))}
          </div>

          {/* Location caption */}
          <div className="absolute bottom-4 right-4 text-white/60 text-xs">
            📍 {HERO_IMAGES[heroIndex].caption}
          </div>
        </div>

        {/* Features */}
        <div className="px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-2xl mx-auto text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-1">
              <MapPin className="w-5 h-5 text-[#E53935]" />
            </div>
            <h3 className="font-semibold text-gray-900 text-sm">Log your travels</h3>
            <p className="text-sm text-gray-400 leading-relaxed">Add where you are and when. Your full travel timeline lives in one place.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-1">
              <Bell className="w-5 h-5 text-[#E53935]" />
            </div>
            <h3 className="font-semibold text-gray-900 text-sm">Keep your people in the loop</h3>
            <p className="text-sm text-gray-400 leading-relaxed">Add contacts by email, then get automatic notifications sent whenever you arrive somewhere new.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-1">
              <Calculator className="w-5 h-5 text-[#E53935]" />
            </div>
            <h3 className="font-semibold text-gray-900 text-sm">Residency calculator</h3>
            <p className="text-sm text-gray-400 leading-relaxed">Track days per country automatically. Stay on top of tax residency rules and visa limits.</p>
          </div>
        </div>
        </div>
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 text-center text-xs text-gray-300">
        © {new Date().getFullYear()} Waldo
      </footer>
    </div>
  );
}