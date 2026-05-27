import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Bell, Users, Calculator } from 'lucide-react';
import { Button } from "@/components/ui/button";

export default function Home() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    base44.auth.isAuthenticated().then((isAuth) => {
      if (isAuth) {
        window.location.href = createPageUrl('Location');
      } else {
        setIsReady(true);
      }
    });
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
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-6">
          <MapPin className="w-8 h-8 text-[#E53935]" />
        </div>

        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 tracking-tight">
          Keep your people in the loop.
        </h1>
        <p className="text-lg text-gray-500 max-w-md mx-auto mb-10 leading-relaxed">
          Waldo lets you log where you are in the world and automatically notify your friends and family whenever you move somewhere new.
        </p>

        <Button
          onClick={handleLogin}
          className="bg-[#E53935] hover:bg-[#D32F2F] text-white h-12 px-8 text-base font-medium rounded-xl"
        >
          Get started
        </Button>

        {/* Features */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-4 gap-8 max-w-3xl mx-auto text-center">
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
            <h3 className="font-semibold text-gray-900 text-sm">Auto-notify your connections</h3>
            <p className="text-sm text-gray-400 leading-relaxed">When you arrive somewhere new, your subscribers get a simple email update.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-1">
              <Users className="w-5 h-5 text-[#E53935]" />
            </div>
            <h3 className="font-semibold text-gray-900 text-sm">Your own friend group</h3>
            <p className="text-sm text-gray-400 leading-relaxed">Add contacts manually or by email. You control who gets notified.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-1">
              <Calculator className="w-5 h-5 text-[#E53935]" />
            </div>
            <h3 className="font-semibold text-gray-900 text-sm">Residency calculator</h3>
            <p className="text-sm text-gray-400 leading-relaxed">Track days per country automatically. Stay on top of tax residency rules and visa limits.</p>
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 text-center text-xs text-gray-300">
        © {new Date().getFullYear()} Waldo
      </footer>
    </div>
  );
}