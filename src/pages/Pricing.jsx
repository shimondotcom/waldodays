import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { CheckCircle, MapPin, Users, Calculator, Share2, Bell, Globe, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';

const FREE_FEATURES = [
  { icon: Users, text: 'Up to 5 connections' },
];

const PRO_FEATURES = [
  { icon: Users, text: 'Unlimited connections' },
  { icon: MapPin, text: 'Everything in Free' },
];

const ALL_FEATURES = [
  { icon: MapPin, text: 'Unlimited location entries & travel log' },
  { icon: Calculator, text: 'Residency calculator (183-day & annual)' },
  { icon: Share2, text: 'Public profile' },
  { icon: Bell, text: 'Email alerts when you arrive somewhere new' },
  { icon: Globe, text: 'X / Twitter auto-sync' },
  { icon: Share2, text: 'Embeddable widget' },
];

export default function Pricing() {
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.isAuthenticated().then(async (authed) => {
      if (authed) {
        const u = await base44.auth.me();
        setUser(u);
        // Auto-trigger checkout if redirected back after login with ?checkout=1
        const params = new URLSearchParams(window.location.search);
        if (params.get('checkout') === '1') {
          // Remove param from URL then start checkout
          window.history.replaceState({}, '', window.location.pathname);
          triggerCheckout();
        }
      }
    });
  }, []);

  const triggerCheckout = async () => {
    if (window.self !== window.top) {
      alert('Checkout only works from the published app, not the preview.');
      return;
    }
    setLoading(true);
    try {
      const res = await base44.functions.invoke('createCheckout', {
        success_url: `${window.location.origin}/Location?subscribed=true`,
        cancel_url: `${window.location.origin}/Pricing`,
      });
      if (res.data?.url) {
        window.location.href = res.data.url;
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async () => {
    if (window.self !== window.top) {
      alert('Checkout only works from the published app, not the preview.');
      return;
    }

    if (!user) {
      // Redirect to login, then come back to /Pricing?checkout=1 to auto-trigger
      base44.auth.redirectToLogin(`${window.location.origin}/Pricing?checkout=1`);
      return;
    }

    triggerCheckout();
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <Link to={createPageUrl('Home')} className="flex items-center gap-2">
          <img
            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png"
            alt="Waldo"
            className="h-10"
          />
        </Link>
        {user ? (
          <Link to={createPageUrl('Location')}>
            <Button variant="ghost" className="text-sm text-gray-500">Back to app</Button>
          </Link>
        ) : (
          <Button variant="ghost" onClick={() => base44.auth.redirectToLogin()} className="text-sm text-gray-500">
            Sign in
          </Button>
        )}
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="text-center mb-10 max-w-2xl">
          <p className="text-xs font-semibold text-[#E53935] uppercase tracking-widest mb-3">Freemium pricing</p>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Start free, upgrade as you grow</h1>
          <p className="text-gray-500 text-lg">Get started with 5 connections for free. Unlock unlimited connections with Pro.</p>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 gap-6 w-full max-w-3xl">
          {/* Free Plan */}
          <div className="border border-gray-200 rounded-2xl shadow-lg overflow-hidden">
            {/* Invisible header to match Pro's "Most Popular" banner */}
            <div className="text-center text-xs font-bold py-2 tracking-widest uppercase" style={{ visibility: 'hidden' }}>
              Placeholder
            </div>
            <div className="p-8 flex flex-col" style={{ minHeight: '420px' }}>
              {/* Invisible badge placeholder to match Pro card spacing */}
              <div className="flex justify-center mb-3" style={{ visibility: 'hidden' }}>
                <div className="inline-block bg-green-100 text-green-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">
                  placeholder
                </div>
              </div>

              {/* Title and description - aligned */}
              <div className="mb-6">
                <h3 className="text-xl font-bold text-gray-900 mb-2">Free</h3>
                <p className="text-sm text-gray-500">Perfect for trying out Waldo</p>
              </div>

              {/* Price - aligned */}
              <div className="flex items-baseline justify-center gap-1 mb-6">
                <span className="text-5xl font-bold text-gray-900">$0</span>
                <span className="text-gray-400 text-lg">/forever</span>
              </div>

              {/* Features - aligned */}
              <ul className="space-y-3 mb-6 flex-1">
                {FREE_FEATURES.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 text-sm text-gray-700">
                    <CheckCircle className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                    {text}
                  </li>
                ))}
              </ul>

              {/* Button - aligned */}
              <Button
                onClick={() => user ? window.location.href = createPageUrl('Location') : base44.auth.redirectToLogin()}
                variant="outline"
                className="w-full h-12 border-2 text-base font-semibold"
              >
                {user ? 'Get Started' : 'Sign Up Free'}
              </Button>
            </div>
          </div>

          {/* Pro Plan */}
          <div className="border-2 border-[#E53935] rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-[#E53935] text-white text-center text-xs font-bold py-2 tracking-widest uppercase">
              Most Popular
            </div>
            <div className="p-8 flex flex-col" style={{ minHeight: '420px' }}>
              {/* Title and description - aligned */}
              <div className="mb-6">
                <h3 className="text-xl font-bold text-gray-900 mb-2">Pro</h3>
                <p className="text-sm text-gray-500">For power users</p>
              </div>

              {/* Trial badge - centered */}
              <div className="flex justify-center mb-3">
                <div className="inline-block bg-green-100 text-green-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">
                  14-day free trial
                </div>
              </div>

              {/* Price - aligned */}
              <div className="flex items-baseline justify-center gap-1 mb-6">
                <span className="text-5xl font-bold text-gray-900">$9.99</span>
                <span className="text-gray-400 text-lg">/month</span>
              </div>

              {/* Features - aligned */}
              <ul className="space-y-3 mb-6 flex-1">
                {PRO_FEATURES.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 text-sm text-gray-700">
                    <CheckCircle className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                    {text}
                  </li>
                ))}
              </ul>

              {/* Button - aligned */}
              <div>
                <Button
                  onClick={handleSubscribe}
                  disabled={loading}
                  className="w-full h-12 bg-[#E53935] hover:bg-[#D32F2F] text-white text-base font-semibold rounded-xl"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  {user ? 'Start Free Trial' : 'Start 14-Day Free Trial'}
                </Button>

                <p className="text-center text-xs text-gray-400 mt-3">
                  Secure payment via Stripe. No hidden fees.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* All Features Section */}
        <div className="w-full max-w-3xl mt-12">
          <h3 className="text-xl font-bold text-gray-900 text-center mb-6">All plans include:</h3>
          <div className="grid md:grid-cols-2 gap-4">
            {ALL_FEATURES.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-gray-700">
                <CheckCircle className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                {text}
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Waldo
      </footer>
    </div>
  );
}