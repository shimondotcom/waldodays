import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { Share2, Globe, User, MapPin } from 'lucide-react';
import WaldoLogo from '../components/WaldoLogo';
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

const ROTATING_WORDS = ['family', 'tribe', 'network', 'crew', 'people'];

export default function Home() {
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const isAuth = await base44.auth.isAuthenticated();
      if (isAuth) {
        window.location.href = createPageUrl('Location');
      } else {
        setIsReady(true);
      }
    };
    checkAuth();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentWordIndex((prev) => (prev + 1) % ROTATING_WORDS.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const handleLogin = () => {
    base44.auth.redirectToLogin(createPageUrl('Location'));
  };

  if (!isReady) {
    return <div className="min-h-screen bg-gray-50" />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <WaldoLogo size="md" />
        
        <Button
          variant="ghost"
          onClick={handleLogin}
          className="rounded-full"
        >
          <User className="w-5 h-5" />
        </Button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Hero Text */}
        <div className="text-center mb-6">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              Find your{' '}
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentWordIndex}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="text-gray-400 inline-block"
                >
                  {ROTATING_WORDS[currentWordIndex]}
                </motion.span>
              </AnimatePresence>
            </h1>
          <p className="text-gray-500 text-lg max-w-md mx-auto mt-4">
            Like Find My Friends, but for your whole network. Keep everyone updated on where you are in the world.
          </p>
        </div>

        {/* Join Button */}
        <div className="mb-10">
          <Button
            onClick={handleLogin}
            className="bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-full px-8 h-12 text-lg font-medium"
          >
            Join Waldo
          </Button>
        </div>

        {/* Feature Icons */}
        <div className="flex items-center justify-center gap-8 md:gap-12 mb-12">
          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <MapPin className="w-7 h-7 text-[#E53935]" />
            </div>
            <span className="text-sm text-gray-600">Post your location</span>
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <Share2 className="w-7 h-7 text-[#E53935]" />
            </div>
            <span className="text-sm text-gray-600">Add your connections</span>
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <Globe className="w-7 h-7 text-[#E53935]" />
            </div>
            <span className="text-sm text-gray-600">Unlock your world</span>
          </div>
        </div>

        {/* Pricing */}
        <div className="w-full max-w-2xl">
          <h3 className="text-center text-sm font-medium text-gray-400 uppercase tracking-wide mb-4">Pricing</h3>
          <div className="grid grid-cols-3 gap-3 md:gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-gray-900">25</div>
              <div className="text-sm text-gray-500 mb-2">connections</div>
              <div className="text-lg font-semibold text-[#E53935]">Free</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-gray-900">100</div>
              <div className="text-sm text-gray-500 mb-2">connections</div>
              <div className="text-lg font-semibold text-gray-900">$10<span className="text-sm text-gray-400">/mo</span></div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-gray-900">1000</div>
              <div className="text-sm text-gray-500 mb-2">connections</div>
              <div className="text-lg font-semibold text-gray-900">$50<span className="text-sm text-gray-400">/mo</span></div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}