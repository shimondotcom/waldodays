import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Share2, Globe, User } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { motion } from "framer-motion";

const ROTATING_WORDS = ['family', 'tribe', 'network', 'crew', 'people'];

export default function Home() {
  const [user, setUser] = useState(null);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [location, setLocation] = useState('');

  useEffect(() => {
    const loadUser = async () => {
      try {
        const userData = await base44.auth.me();
        setUser(userData);
        // If logged in, redirect to Location dashboard
        if (userData) {
          window.location.href = createPageUrl('Location');
        }
      } catch (e) {
        // Not logged in - stay on home
      }
    };
    loadUser();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentWordIndex((prev) => (prev + 1) % ROTATING_WORDS.length);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleLogin = () => {
    base44.auth.redirectToLogin(createPageUrl('Location'));
  };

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
        
        {user ? (
          <Link to={createPageUrl('Location')}>
            <Avatar className="w-9 h-9 border-2 border-gray-100">
              <AvatarImage src={user.avatar} />
              <AvatarFallback className="bg-gray-100">
                <User className="w-4 h-4" />
              </AvatarFallback>
            </Avatar>
          </Link>
        ) : (
          <Button
            variant="ghost"
            onClick={handleLogin}
            className="rounded-full"
          >
            <User className="w-5 h-5" />
          </Button>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Hero Text */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
            Find your{' '}
            <motion.span
              key={currentWordIndex}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-gray-400"
            >
              {ROTATING_WORDS[currentWordIndex]}
            </motion.span>
          </h1>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-2 mb-12">
          <Input
            placeholder="Where are you?"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-48 md:w-64 bg-white border-gray-200 rounded-full px-4 h-10"
          />
          <Button
            variant="outline"
            className="h-10 w-10 p-0 rounded-full border-gray-200"
          >
            <span className="text-lg">📅</span>
          </Button>
          <Button
            onClick={user ? () => window.location.href = createPageUrl('Location') : handleLogin}
            className="bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-full px-6 h-10"
          >
            Post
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