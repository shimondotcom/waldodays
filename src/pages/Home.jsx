import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Share2, Globe, User } from 'lucide-react';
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
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#E53935] rounded-lg flex items-center justify-center">
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-gray-900 text-lg tracking-tight">WALDO</span>
        </div>
        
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
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
                          Find your{' '}
                          <span className="inline-block relative w-32 text-left">
                            <AnimatePresence mode="wait">
                              <motion.span
                                key={currentWordIndex}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ duration: 0.3, ease: "easeInOut" }}
                                className="text-gray-400 absolute left-0"
                              >
                                {ROTATING_WORDS[currentWordIndex]}
                              </motion.span>
                            </AnimatePresence>
                          </span>
                        </h1>
        </div>

        {/* Join Button */}
        <div className="mb-12">
          <Button
            onClick={handleLogin}
            className="bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-full px-8 h-12 text-lg font-medium"
          >
            Join Waldo
          </Button>
        </div>

        {/* Feature Icons */}
        <div className="flex items-center justify-center gap-12 md:gap-16">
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
      </main>
    </div>
  );
}