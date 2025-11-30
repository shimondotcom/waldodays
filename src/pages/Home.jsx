import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Share2, Globe, User } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function Home() {
  const [isReady, setIsReady] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [isSubmittingWaitlist, setIsSubmittingWaitlist] = useState(false);
  const [showWaitlistDialog, setShowWaitlistDialog] = useState(false);

  const handleJoinWaitlist = async (e) => {
    e.preventDefault();
    if (!waitlistEmail) return;

    setIsSubmittingWaitlist(true);
    try {
      // Check if already exists
      const existing = await base44.entities.Waitlist.filter({ email: waitlistEmail });
      if (existing.length > 0) {
        toast.info("You are already on the waitlist!");
        setShowWaitlistDialog(false);
        return;
      }

      await base44.entities.Waitlist.create({ email: waitlistEmail });
      toast.success("You've been added to the waitlist!");
      setShowWaitlistDialog(false);
      setWaitlistEmail("");
    } catch (error) {
      toast.error("Failed to join waitlist. Please try again.");
      console.error(error);
    } finally {
      setIsSubmittingWaitlist(false);
    }
  };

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
    base44.auth.redirectToLogin(createPageUrl('Location'));
  };

  if (!isReady) {
    return <div className="min-h-screen bg-gray-50" />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-center relative">
        <img 
          src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" 
          alt="Waldo" 
          className="h-12"
        />

        <Button
          variant="ghost"
          onClick={handleLogin}
          className="rounded-full absolute right-6 font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100"
        >
          Sign In
        </Button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Hero Text */}
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 tracking-tight">
            Unlock your world
          </h1>
          <p className="text-lg text-gray-600 max-w-md mx-auto">
            Like Find My Friends, but for your whole network. Keep everyone updated on where you are in the world.
          </p>
        </div>

        {/* Join Buttons */}
        <div className="mb-12 flex flex-col items-center gap-4">
          <Button
            onClick={handleLogin}
            className="bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-full px-8 h-12 text-lg font-medium min-w-[200px]"
          >
            Enter Invite Code
          </Button>

          <Dialog open={showWaitlistDialog} onOpenChange={setShowWaitlistDialog}>
            <DialogTrigger asChild>
              <Button variant="ghost" className="text-gray-600 hover:text-gray-900">
                Don't have a code? Join Waitlist
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Join the Waitlist</DialogTitle>
                <DialogDescription>
                  Waldo is currently invite-only. Enter your email to be notified when we open up spots!
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleJoinWaitlist} className="space-y-4 mt-4">
                <Input
                  type="email"
                  placeholder="your@email.com"
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  required
                />
                <Button 
                  type="submit" 
                  className="w-full bg-[#E53935] hover:bg-[#D32F2F]"
                  disabled={isSubmittingWaitlist}
                >
                  {isSubmittingWaitlist ? <Loader2 className="w-4 h-4 animate-spin" /> : "Join Waitlist"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Feature Icons */}
        <div className="flex items-center justify-center gap-12 md:gap-16">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <MapPin className="w-7 h-7 text-[#E53935]" />
            </div>
            <span className="text-sm text-gray-600">Post your location</span>
          </div>
          
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <Share2 className="w-7 h-7 text-[#E53935]" />
            </div>
            <span className="text-sm text-gray-600">Add your connections</span>
          </div>
          
          <div className="flex flex-col items-center gap-3 text-center">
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