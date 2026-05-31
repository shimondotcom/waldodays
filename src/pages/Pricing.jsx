import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { CheckCircle, MapPin, Users, Calculator, Share2, Bell, Globe, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';

const FEATURES = [
  { icon: MapPin, text: 'Unlimited location entries & travel log' },
  { icon: Calculator, text: 'Residency calculator (183-day & annual)' },
  { icon: Users, text: 'Connections & follower notifications' },
  { icon: Share2, text: 'Public profile & embeddable widget' },
  { icon: Bell, text: 'Email alerts when you arrive somewhere new' },
  { icon: Globe, text: 'X / Twitter auto-sync' },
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
        <div className="text-center mb-10 max-w-xl">
          <p className="text-xs font-semibold text-[#E53935] uppercase tracking-widest mb-3">Simple pricing</p>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">One plan. Everything included.</h1>
          <p className="text-gray-500 text-lg">Know where you stand — and share it with the world.</p>
        </div>

        {/* Pricing Card */}
        <div className="w-full max-w-sm border-2 border-[#E53935] rounded-2xl shadow-xl overflow-hidden">
          {/* Badge */}
          <div className="bg-[#E53935] text-white text-center text-xs font-bold py-2 tracking-widest uppercase">
            Early Access — Limited Time
          </div>

          <div className="p-8">
            {/* Price */}
            <div className="text-center mb-6">
              <div className="inline-block bg-green-100 text-green-700 text-xs font-bold px-3 py-1 rounded-full mb-3 uppercase tracking-wide">
                14-day free trial
              </div>
              <div className="flex items-end justify-center gap-1">
                <span className="text-gray-400 text-xl line-through mb-1">$14.99</span>
              </div>
              <div className="flex items-end justify-center gap-1">
                <span className="text-5xl font-bold text-gray-900">$9.99</span>
                <span className="text-gray-400 mb-2">/month</span>
              </div>
              <p className="text-sm text-gray-400 mt-1">Free for 14 days, then $9.99/mo. Cancel anytime.</p>
            </div>

            {/* Features */}
            <ul className="space-y-3 mb-8">
              {FEATURES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm text-gray-700">
                  <CheckCircle className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                  {text}
                </li>
              ))}
            </ul>

            {/* CTA */}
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
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Waldo
      </footer>
    </div>
  );
}