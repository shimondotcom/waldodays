import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Mail, Loader2, CheckCircle } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function Home() {
  const [isReady, setIsReady] = useState(false);
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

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

  const handleLogin = () => {
    const targetUrl = new URL(createPageUrl('Location'), window.location.origin).toString();
    base44.auth.redirectToLogin(targetUrl);
  };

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
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-6">
          <MapPin className="w-8 h-8 text-[#E53935]" />
        </div>

        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 tracking-tight">
          Find Shimon
        </h1>
        <p className="text-lg text-gray-500 max-w-sm mx-auto mb-10">
          Subscribe to get email updates whenever Shimon travels to a new place in the world.
        </p>

        {subscribed ? (
          <div className="flex flex-col items-center gap-3 text-green-600">
            <CheckCircle className="w-10 h-10" />
            <p className="text-lg font-medium">You're subscribed!</p>
            <p className="text-sm text-gray-500">You'll hear from Shimon next time he travels somewhere new.</p>
          </div>
        ) : (
          <form onSubmit={handleSubscribe} className="w-full max-w-sm flex flex-col gap-3">
            <Input
              type="text"
              placeholder="Your first name (optional)"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="h-12 text-base"
            />
            <Input
              type="email"
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-12 text-base"
            />
            <Button
              type="submit"
              disabled={isSubmitting || !email.trim()}
              className="bg-[#E53935] hover:bg-[#D32F2F] text-white h-12 text-base font-medium"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Subscribe to Updates'}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}