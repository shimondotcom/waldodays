import React, { useState, useEffect } from 'react';
import { createPageUrl } from '../utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Share2, Globe, User, BookOpen, Shield, Check, X } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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

  // Waitlist functionality removed
  const handleJoinWaitlist = (e) => {
      e.preventDefault();
      handleLogin();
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
    // Construct absolute URL to ensure correct redirect after login
    const targetUrl = new URL(createPageUrl('Location'), window.location.origin).toString();
    base44.auth.redirectToLogin(targetUrl);
  };

  const plans = [
    {
      name: "Free",
      price: "$0",
      description: "Perfect for getting started",
      features: [
        "Basic location tracking",
        "10 journal entries per month",
        "Limited photo storage",
        "Up to 25 Connections",
        "Newsfeed access",
        "Standard sharing"
      ],
      notIncluded: [
        "Residency calendar",
        "Advanced privacy controls",
        "Detailed analytics"
      ],
      buttonText: "Get Started",
      buttonVariant: "outline",
      popular: false
    },
    {
      name: "Plus",
      price: "$4.99",
      period: "/month",
      description: "For the avid traveler",
      features: [
        "Unlimited location tracking",
        "Unlimited journal entries",
        "Increased photo storage",
        "Up to 100 Connections",
        "Priority support",
        "Everything in Free"
      ],
      notIncluded: [
        "Residency calendar",
        "Advanced privacy controls"
      ],
      buttonText: "Upgrade to Plus",
      buttonVariant: "default",
      popular: true
    },
    {
      name: "Premium",
      price: "$9.99",
      period: "/month",
      description: "The complete experience",
      features: [
        "Unlimited Connections",
        "Residency Calendar",
        "Advanced Privacy Controls",
        "Detailed Travel Analytics",
        "Unlimited Photo Storage",
        "Everything in Plus"
      ],
      notIncluded: [],
      buttonText: "Go Premium",
      buttonVariant: "default",
      popular: false
    }
  ];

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
          Get Started
        </Button>
        </div>

        {/* Feature Icons */}
        <div className="grid grid-cols-2 md:flex md:flex-row items-start justify-center gap-y-8 gap-x-4 md:gap-12 max-w-4xl mx-auto px-4">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <MapPin className="w-7 h-7 text-[#E53935]" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-medium text-gray-900">Track Locations</span>
              <span className="text-sm text-gray-500">Log your travels</span>
            </div>
          </div>
          
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <BookOpen className="w-7 h-7 text-[#E53935]" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-medium text-gray-900">Travel Journal</span>
              <span className="text-sm text-gray-500">Photos & memories</span>
            </div>
          </div>
          
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <Share2 className="w-7 h-7 text-[#E53935]" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-medium text-gray-900">Connect</span>
              <span className="text-sm text-gray-500">Share with friends</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 bg-white rounded-xl border border-gray-100 flex items-center justify-center shadow-sm">
              <Shield className="w-7 h-7 text-[#E53935]" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-medium text-gray-900">Privacy First</span>
              <span className="text-sm text-gray-500">Control your data</span>
            </div>
          </div>
        </div>

        {/* Memberships Section */}
        <div className="w-full max-w-7xl mt-24 mb-12">
          <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Simple, transparent memberships</h2>
              <p className="text-lg text-gray-500">Choose the membership that fits your journey.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 px-4">
              {plans.map((plan) => (
                  <Card key={plan.name} className={`relative flex flex-col ${plan.popular ? 'border-[#E53935] shadow-lg scale-105 z-10' : 'border-gray-200'}`}>
                      {plan.popular && (
                          <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#E53935] text-white px-4 py-1 rounded-full text-sm font-medium shadow-sm">
                              Most Popular
                          </div>
                      )}
                      <CardHeader>
                          <CardTitle className="text-2xl">{plan.name}</CardTitle>
                          <CardDescription>{plan.description}</CardDescription>
                          <div className="mt-4 flex items-baseline">
                              <span className="text-4xl font-bold tracking-tight text-gray-900">{plan.price}</span>
                              {plan.period && <span className="text-gray-500 ml-1">{plan.period}</span>}
                          </div>
                      </CardHeader>
                      <CardContent className="flex-1">
                          <ul className="space-y-3">
                              {plan.features.map((feature) => (
                                  <li key={feature} className="flex items-start gap-2">
                                      <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                                      <span className="text-gray-600 text-sm">{feature}</span>
                                  </li>
                              ))}
                              {plan.notIncluded.map((feature) => (
                                  <li key={feature} className="flex items-start gap-2 opacity-50">
                                      <X className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                                      <span className="text-gray-500 text-sm">{feature}</span>
                                  </li>
                              ))}
                          </ul>
                      </CardContent>
                      <CardFooter>
                          <Button 
                              onClick={handleLogin}
                              className={`w-full ${plan.popular ? 'bg-[#E53935] hover:bg-[#D32F2F]' : ''}`}
                              variant={plan.buttonVariant}
                          >
                              {plan.buttonText}
                          </Button>
                      </CardFooter>
                  </Card>
              ))}
          </div>
        </div>
      </main>
    </div>
  );
}