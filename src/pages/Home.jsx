import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { waldo } from '@/api/waldoClient';
import { MapPin, Bell, Globe, Twitter, Link2, CheckCircle, EyeOff, Users, Menu, X, Smartphone, Zap, Shield, CalendarDays } from 'lucide-react';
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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    waldo.auth.isAuthenticated().then((isAuth) => {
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
    waldo.auth.redirectToLogin(new URL(createPageUrl('Location'), window.location.origin).toString());
  };

  if (!isReady) return <div className="min-h-screen bg-white" />;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-100 px-4 md:px-6 py-4 flex items-center justify-between relative">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/waldo-logo.png"
            alt="Waldo"
            className="h-9 shrink-0"
            loading="eager"
            fetchPriority="high"
          />
          <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full shrink-0">in beta</span>
        </div>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-3">
          <Button variant="ghost" onClick={handleLogin} className="text-gray-500 hover:text-gray-800 text-sm">
            Sign In
          </Button>
          <Button onClick={handleLogin} className="bg-[#E53935] hover:bg-[#D32F2F] text-white text-sm h-9 px-4 rounded-lg">
            Get started free
          </Button>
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
            <button onClick={() => { setMenuOpen(false); handleLogin(); }} className="text-left text-sm text-gray-700 font-medium py-2">
              Sign In
            </button>
            <Button onClick={() => { setMenuOpen(false); handleLogin(); }} className="bg-[#E53935] hover:bg-[#D32F2F] text-white text-sm h-9 px-4 rounded-lg w-full">
              Get started free
            </Button>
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
              Your personal location journal.
            </h1>
            <p className="text-base md:text-lg text-white/85 max-w-lg mx-auto mb-3 leading-relaxed drop-shadow">
              Keep a beautiful record of everywhere you've been. Share your journey with the people who matter.
            </p>
            <p className="text-sm text-white/60 mb-8 drop-shadow">Simple, private, and always yours to control.</p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={handleLogin} className="bg-[#E53935] hover:bg-[#D32F2F] text-white h-12 px-8 text-base font-medium rounded-xl shadow-lg flex items-center gap-2">
                Get started free
              </Button>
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
              <p className="text-xs font-semibold text-[#E53935] uppercase tracking-widest mb-3">Simple & private</p>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Your location history, beautifully organized</h2>
              <p className="text-gray-500 max-w-2xl mx-auto leading-relaxed">
                Waldo is your personal location journal. Add places you've visited, track how long you stayed, and share your journey with friends and family.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-6 rounded-2xl bg-gray-50">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-gray-100">
                  <MapPin className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Add your locations</h3>
                <p className="text-sm text-gray-500 leading-relaxed">Search for any city and add it to your journal. Include dates, photos, and notes about your trip.</p>
              </div>
              <div className="text-center p-6 rounded-2xl bg-gray-50">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-gray-100">
                  <Zap className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">See your calendar</h3>
                <p className="text-sm text-gray-500 leading-relaxed">A visual calendar of where you were and when — a complete record of every stay, organized by date.</p>
              </div>
              <div className="text-center p-6 rounded-2xl bg-gray-50">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-gray-100">
                  <Bell className="w-5 h-5 text-[#E53935]" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Share with connections</h3>
                <p className="text-sm text-gray-500 leading-relaxed">Invite friends and family to follow your journey. They'll see where you are and get updates when you travel.</p>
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
                {['Add cities and track your travel history', 'See how long you spent in each place', 'Complete control over what you share'].map(item => (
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

        {/* Feature 2: Calendar */}
        <section className="px-6 py-20 bg-gray-50">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            {/* Calendar Mockup */}
            <div className="rounded-2xl border border-gray-200 shadow-xl overflow-hidden bg-white order-2 md:order-1">
              <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
                <span className="ml-2 text-xs text-gray-400 font-medium">May 2025</span>
              </div>
              <div className="p-4">
                {/* Month header */}
                <div className="grid grid-cols-7 mb-1">
                  {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
                    <div key={d} className="text-center text-xs font-semibold text-gray-400 py-1">{d}</div>
                  ))}
                </div>
                {/* Calendar days — May 2025 starts on Thursday (col 5) */}
                {(() => {
                  const days = [];
                  // Empty cells before May 1
                  for (let i = 0; i < 3; i++) days.push({ day: null });
                  // May 1–31: 1-19 = Lisbon 🇵🇹, 20-31 = Paris 🇫🇷
                  for (let d = 1; d <= 31; d++) {
                    const isLisbon = d <= 19;
                    days.push({ day: d, isLisbon, isParis: !isLisbon, isToday: d === 28 });
                  }
                  return (
                    <div className="grid grid-cols-7 gap-0.5">
                      {days.map((cell, i) => (
                        <div key={i} className={`relative aspect-square flex flex-col items-center justify-center rounded-lg text-xs font-medium
                          ${!cell.day ? '' : cell.isToday ? 'bg-[#E53935] text-white' : cell.isLisbon ? 'bg-red-50 text-gray-700' : 'bg-blue-50 text-gray-700'}`}>
                          {cell.day && <span>{cell.day}</span>}
                          {cell.day && <span className="text-[8px] leading-none mt-0.5 opacity-70">{cell.isLisbon ? '🇵🇹' : '🇫🇷'}</span>}
                        </div>
                      ))}
                    </div>
                  );
                })()}
                <div className="mt-3 pt-3 border-t border-gray-100 flex gap-4 text-xs text-gray-500">
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-50 border border-red-200 inline-block"></span> Lisbon</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-50 border border-blue-200 inline-block"></span> Paris</span>
                </div>
              </div>
            </div>
            <div className="order-1 md:order-2">
              <div className="inline-flex items-center gap-2 bg-red-50 text-[#E53935] text-xs font-semibold px-3 py-1.5 rounded-full mb-4">
                <CalendarDays className="w-3.5 h-3.5" /> Calendar
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4 leading-tight">A calendar of everywhere you've stayed</h2>
              <p className="text-gray-500 leading-relaxed mb-6">See every day of the year mapped to a location. Waldo keeps a precise, date-by-date record of where you were — so you never have to guess.</p>
              <ul className="space-y-2">
                {['Every stay logged with exact dates', 'See any month, year, or your full history', 'Know exactly how many days in each place'].map(item => (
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
                  {'<script src="waldo.community/embed/...">'}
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
            <h2 className="text-3xl font-bold text-white mb-4">Start your location journal</h2>
            <p className="text-white/80 mb-2 text-lg">A beautiful way to remember and share your travels.</p>
            <p className="text-white/60 mb-8 text-sm">Free to use. No credit card required.</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={handleLogin} className="bg-white text-[#E53935] hover:bg-gray-100 h-12 px-10 text-base font-semibold rounded-xl shadow-lg">
                Get started free
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-gray-400" style={{ pointerEvents: 'auto' }}>
        <div className="flex items-center gap-4">
          <span className="text-gray-300">© {new Date().getFullYear()} Waldo</span>
          <a href="/privacy" className="text-gray-400 hover:text-[#E53935]">Privacy Policy</a>
          <a href="/terms" className="text-gray-400 hover:text-[#E53935]">Terms of Service</a>
        </div>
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