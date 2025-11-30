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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data } = await base44.functions.invoke('verifyInvite', { code });
      if (data.success) {
        toast.success("Welcome to Waldo!");
        window.location.href = createPageUrl('Location');
      } else {
        toast.error(data.error || "Invalid code");
      }
    } catch (error) {
      toast.error("Failed to verify code. Please try again.");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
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
          <CardTitle className="text-2xl font-bold text-gray-900">Enter Invite Code</CardTitle>
          <CardDescription className="text-gray-500">
            Waldo is currently invite-only. Please enter the 6-digit code sent to your email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              type="text"
              placeholder="123456"
              className="text-center text-2xl tracking-widest h-14 font-mono"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
            />
            <Button 
              type="submit" 
              className="w-full h-12 text-lg bg-[#E53935] hover:bg-[#D32F2F]"
              disabled={code.length < 6 || isLoading}
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Join Waldo"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex justify-center border-t border-gray-50 pt-6">
            <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-900">
                Log out
            </button>
        </CardFooter>
      </Card>
    </div>
  );
}