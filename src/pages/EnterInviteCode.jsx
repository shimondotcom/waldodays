import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '../utils';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Loader2, ArrowRight } from 'lucide-react';
import { toast } from "sonner";

export default function EnterInviteCode() {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false);
  const [userEmail, setUserEmail] = useState('');

  React.useEffect(() => {
    base44.auth.me().then(user => {
        if (user) setUserEmail(user.email);
    });
  }, []);

  const handleJoinWaitlist = async () => {
    setIsJoiningWaitlist(true);
    try {
        const existing = await base44.entities.Waitlist.filter({ email: userEmail });
        if (existing.length > 0) {
            toast.info("You are already on the waitlist!");
        } else {
            await base44.entities.Waitlist.create({ email: userEmail });
            toast.success("You've been added to the waitlist!");
        }
    } catch (error) {
        toast.error("Failed to join waitlist.");
    } finally {
        setIsJoiningWaitlist(false);
    }
  };

  // Auto-redirect for legacy invite links
  React.useEffect(() => {
    const timer = setTimeout(() => {
      window.location.href = createPageUrl('Location');
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    window.location.href = createPageUrl('Location');
  };

  const handleLogout = async () => {
      await base44.auth.logout();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white shadow-xl border-gray-100">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto mb-4 w-12 h-12 bg-red-50 rounded-full flex items-center justify-center">
            <span className="text-2xl">✉️</span>
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">Welcome to Waldo</CardTitle>
          <CardDescription className="text-gray-500">
            Good news! Waldo is now open to everyone. No invite code needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center space-y-4 py-4">
            <p className="text-lg text-gray-700">Redirecting you to the app...</p>
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#E53935]" />
            
            <Button 
              onClick={() => window.location.href = createPageUrl('Location')}
              className="w-full h-12 text-lg bg-[#E53935] hover:bg-[#D32F2F] mt-4"
            >
              Go to App Now
            </Button>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-4 border-t border-gray-50 pt-6">
            <div className="text-center">
                <p className="text-sm text-gray-500 mb-2">Don't have a code?</p>
                <Button 
                    variant="outline" 
                    onClick={handleJoinWaitlist}
                    disabled={isJoiningWaitlist || !userEmail}
                    className="w-full"
                >
                    {isJoiningWaitlist ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Request Access / Join Waitlist
                </Button>
            </div>
            <div className="flex justify-center">
                <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-900">
                    Log out
                </button>
            </div>
            <div className="text-center mt-4">
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Unlock your world</p>
            </div>
        </CardFooter>
      </Card>
    </div>
  );
}