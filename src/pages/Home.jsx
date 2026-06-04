import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Bell, Globe, Twitter, Link2, CheckCircle, EyeOff, Users, Menu, X, Smartphone, Zap, Shield } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Link } from 'react-router-dom';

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
  const [menuOpen, setMenuOpen] = useState(false);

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
      <header className="border-b border-gray-100 px-4 md:px-6 py-4 flex items-center justify-between relative">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png"
            alt="Waldo"
            className="h-9 shrink-0"
            loading="eager"
            fetchPriority="high"
          />
          <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full shrink-0">in beta</span>
        </div>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-3">
          <Link to="/Pricing" className="text-sm text-gray-500 hover:text-gray-800 font-medium">
            Pricing
          </Link>
          <Button variant="ghost" onClick={handleLogin} className="text-gray-500 hover:text-gray-800 text-sm">
            Sign In
          </Button>
          <Link to="/Pricing?checkout=1">
            <Button className="bg-[#E53935] hover:bg-[#D32F2F] text-white text-sm h-9 px-4 rounded-lg">
              Try free
            </Button>
          </Link>
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
          onClick={() => setMenuOpen(o => !o)}
          aria-label="Menu"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Mobile dropdown */}
        {menuOpen && (
          <div className="md:hidden absolute top-full right-0 left-0 bg-white border-b border-gray-100 shadow-lg z-50 flex flex-col px-6 py-4 gap-3">
            <Link to="/Pricing" className="text-sm text-gray-700 font-medium py-2" onClick={() => setMenuOpen(false)}>
              Pricing
            </Link>
            <button onClick={() => { setMenuOpen(false); handleLogin(); }} className="text-left text-sm text-gray-700 font-medium py-2">
              Sign In
            </button>
            <Link to="/Pricing?checkout=1" onClick={() => setMenuOpen(false)}>
              <Button className="bg-[#E53935] hover:bg-[#D32F2F] text-white text-sm h-9 px-4 rounded-lg w-full">
                Try free
              </Button>
            </Link>
          </div>
        )}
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
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/60 to-black/85" />

          {/* Hero text on top of image */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mb-5 border border-white/30">
              <MapPin className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight drop-shadow-md">
              Your location, on autopilot.
            </h1>
            <p className="text-base md:text-lg text-white/85 max-w-lg mx-auto mb-3 leading-relaxed drop-shadow">
              Install the app, enable location — Waldo does the rest. Your city updates automatically, so your people always know where you are in the world.
            </p>
            <p className="text-sm text-white/60 mb-8 drop-shadow">No manual entry. No check-ins. Just open it once.</p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/Pricing?checkout=1">
                <Button className="bg-[#E53935] hover:bg-[#D32F2F] text-white h-12 px-8 text-base font-medium rounded-xl shadow-lg flex items-center gap-2">
                  <Smartphone className="w-4 h-4" /> Get the app free
                </Button>
              </Link>
              <Button variant="ghost" onClick={handleLogin} className="text-white/80 hover:text-white hover:bg-white/10 h-12 px-6 text-base rounded-xl border border-white/20">
                Sign in
              </Button>
            </div>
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

        {/* How it works */}
        <section className="px-6 py-16 bg-white border-b border-gray-100">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-10">
              <p className="text-xs font-semibold text-[#E53935] uppercase tracking-widest mb-3">Zero effort, always up to date</p>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Set it up once. Never think about it again.</h2>
              <p className="text-gray-500 max-w-2xl mx-auto leading-relaxed">
                Waldo runs quietly in the background on your phone. When you land somewhere new, it detects the city and updates your location automatically — no check-ins, no manual entries, no fuss.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-6 rounded-2xl bg-gray-50">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-gray-100">
                  <Smartphone className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Install & allow location</h3>
                <p className="text-sm text-gray-500 leading-relaxed">Download the app, enable background GPS once. That's it — Waldo takes care of everything from there.</p>
              </div>
              <div className="text-center p-6 rounded-2xl bg-gray-50">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-gray-100">
                  <Zap className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Auto-updates as you move</h3>
                <p className="text-sm text-gray-500 leading-relaxed">When you arrive in a new city, Waldo detects it and updates your location — city-level only, never street-level precision.</p>
              </div>
              <div className="text-center p-6 rounded-2xl bg-gray-50">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-gray-100">
                  <Bell className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Your people stay in the loop</h3>
                <p className="text-sm text-gray-500 leading-relaxed">Waldo notifies your connections when you arrive somewhere new — so they always know where you are without you having to post anything.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Feature 1: Location Table */}
        <section className="px-6 py-20 bg-white">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-red-50 text-[#E53935] text-xs font-semibold px-3 py-1.5 rounded-full mb-4">
                <MapPin className="w-3.5 h-3.5" /> Location Log
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4 leading-tight">A living record of everywhere you've been</h2>
              <p className="text-gray-500 leading-relaxed mb-6">Your location history builds itself as you travel. Every city, every stay — automatically logged with dates and duration. No manual entry needed.</p>
              <ul className="space-y-2">
                {['GPS auto-populates your location as you move', 'Instantly see how long you spent anywhere', 'Edit or add entries manually anytime'].map(item => (
                  <li key={item} className="flex items-center gap-2 text-sm text-gray-600">
                    <CheckCircle className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            {/* Location Table Mockup */}
            <div className="rounded-2xl border border-gray-200 shadow-xl overflow-hidden bg-white">
              <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
                <span className="ml-2 text-xs text-gray-400 font-medium">My Locations</span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Location</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Dates</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Days</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { flag: '🇫🇷', city: 'Paris', country: 'France', dates: 'May 20 – now', days: 9, active: true },
                    { flag: '🇮🇹', city: 'Rome', country: 'Italy', dates: 'May 1 – May 20', days: 20, active: false },
                    { flag: '🇪🇸', city: 'Barcelona', country: 'Spain', dates: 'Mar 15 – Apr 30', days: 46, active: false },
                    { flag: '🇵🇹', city: 'Lisbon', country: 'Portugal', dates: 'Jan 1 – Mar 15', days: 74, active: false },
                  ].map((row) => (
                    <tr key={row.city} className={`border-b border-gray-50 ${row.active ? 'bg-red-50/40' : ''}`}>
                      <td className="px-4 py-2.5 font-medium text-gray-800 flex items-center gap-2">
                        <span className="text-base">{row.flag}</span>
                        <div>
                          <div className="text-sm font-semibold text-gray-800">{row.city}</div>
                          <div className="text-xs text-gray-400">{row.country}</div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">{row.dates}</td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${row.active ? 'bg-[#E53935] text-white' : 'bg-gray-100 text-gray-600'}`}>
                          {row.days}d {row.active && '📍'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Feature 2: Footprint */}
        <section className="px-6 py-20 bg-gray-50">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            {/* Footprint Mockup */}
            <div className="rounded-2xl border border-gray-200 shadow-xl overflow-hidden bg-white order-2 md:order-1">
              <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
                <span className="ml-2 text-xs text-gray-400 font-medium">Your Footprint</span>
              </div>
              <div className="p-4 space-y-3">
                <div className="flex gap-2 mb-4">
                  {['This year', 'Last 365 days', 'All time'].map((tab, i) => (
                    <span key={tab} className={`text-xs px-3 py-1 rounded-full font-medium ${i === 0 ? 'bg-[#E53935] text-white' : 'bg-gray-100 text-gray-500'}`}>{tab}</span>
                  ))}
                </div>
                {[
                  { flag: '🇵🇹', country: 'Portugal', days: 74, pct: 40, color: 'bg-[#E53935]' },
                  { flag: '🇪🇸', country: 'Spain', days: 46, pct: 25, color: 'bg-[#FF9800]' },
                  { flag: '🇮🇹', country: 'Italy', days: 20, pct: 11, color: 'bg-[#4CAF50]' },
                  { flag: '🇫🇷', country: 'France', days: 9, pct: 5, color: 'bg-[#2196F3]' },
                  { flag: '🇺🇸', country: 'United States', days: 34, pct: 19, color: 'bg-[#9C27B0]' },
                ].map(row => (
                  <div key={row.country}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-gray-700 flex items-center gap-1.5"><span>{row.flag}</span>{row.country}</span>
                      <span className="text-xs font-semibold text-gray-600">{row.days} days</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full ${row.color} rounded-full`} style={{ width: `${row.pct}%` }} />
                    </div>
                  </div>
                ))}
                <div className="pt-2 border-t border-gray-100 flex justify-between text-xs text-gray-400">
                  <span>183 days · 5 countries</span>
                </div>
              </div>
            </div>
            <div className="order-1 md:order-2">
              <div className="inline-flex items-center gap-2 bg-red-50 text-[#E53935] text-xs font-semibold px-3 py-1.5 rounded-full mb-4">
                <Globe className="w-3.5 h-3.5" /> Footprint
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4 leading-tight">See the shape of your life in the world</h2>
              <p className="text-gray-500 leading-relaxed mb-6">Because your location is always up to date, your footprint is too. Watch your world map grow in real time as you move — no input required.</p>
              <ul className="space-y-2">
                {['Days per country, always current & accurate', 'Year-by-year and all-time views', 'US state-by-state breakdown too'].map(item => (
                  <li key={item} className="flex items-center gap-2 text-sm text-gray-600">
                    <CheckCircle className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Feature 3: Share / Embed / Twitter */}
        <section className="px-6 py-20 bg-white">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-gray-900 mb-3">Share your location, your way</h2>
              <p className="text-gray-500 max-w-xl mx-auto">Whether it's a link for your friends, a live widget for your website, or a post on X — Waldo has you covered.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Public Profile */}
              <div className="rounded-2xl border border-gray-200 p-6 hover:shadow-lg transition-shadow flex flex-col items-center text-center">
                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center mb-4">
                   <Link2 className="w-5 h-5 text-[#E53935]" />
                 </div>
                <h3 className="font-semibold text-gray-900 mb-2">Public Profile Link</h3>
                <p className="text-sm text-gray-500 leading-relaxed mb-4">A simple link anyone can open — no sign-up needed. Visitors can see your current location and subscribe to get notified when you move.</p>
                <div className="bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-400 font-mono">waldo.community/u/yourname</div>
              </div>
              {/* Embed */}
              <div className="rounded-2xl border border-gray-200 p-6 hover:shadow-lg transition-shadow flex flex-col items-center text-center">
                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center mb-4">
                  <Globe className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Live Website Embed</h3>
                <p className="text-sm text-gray-500 leading-relaxed mb-4">Paste one line of code into your site and show your live location. Updates automatically — no maintenance needed.</p>
                <div className="bg-gray-900 rounded-lg px-3 py-2 text-xs text-green-400 font-mono overflow-hidden">
                  {'<script src="waldo.app/embed/...">'}
                </div>
              </div>
              {/* Twitter */}
              <div className="rounded-2xl border border-gray-200 p-6 hover:shadow-lg transition-shadow flex flex-col items-center text-center">
                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center mb-4">
                  <Twitter className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">X / Twitter Sync</h3>
                <p className="text-sm text-gray-500 leading-relaxed mb-4">Connect your X account and Waldo auto-posts when you arrive somewhere new — keeping your followers in the loop effortlessly.</p>
                <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                  <span className="text-base">🌍</span> Now in Paris, France
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-6 py-20 bg-[#E53935]">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-bold text-white mb-4">Install once. Stay connected forever.</h2>
            <p className="text-white/80 mb-2 text-lg">Download the app, enable location, and let Waldo handle the rest.</p>
            <p className="text-white/60 mb-8 text-sm">Start with 5 connections free. Upgrade to Pro for up to 150 connections.</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/Pricing?checkout=1">
                <Button className="bg-white text-[#E53935] hover:bg-gray-100 h-12 px-10 text-base font-semibold rounded-xl shadow-lg flex items-center gap-2">
                  <Smartphone className="w-4 h-4" /> Get the app free
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-gray-400" style={{ pointerEvents: 'auto' }}>
        <div className="text-gray-300">© {new Date().getFullYear()} Waldo</div>
        <a
          href="https://x.com/waldocommunity"
          target="_blank"
          rel="noopener noreferrer"
          className="text-gray-400 hover:text-[#E53935] transition-all duration-200 hover:scale-110 inline-block"
          style={{ pointerEvents: 'auto', zIndex: 1000, position: 'relative' }}
        >
          <Twitter className="w-4 h-4" />
        </a>
      </footer>
    </div>
  );
}