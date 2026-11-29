import React, { useState } from 'react';
import { X, MapPin, Users, Share2, Calculator, ChevronRight, ChevronLeft } from 'lucide-react';
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    icon: '👋',
    title: 'Welcome to Waldo!',
    description: "Waldo lets you share where you are in the world — at the city level, not GPS. Perfect for friends, family, colleagues, and fans. Here's a quick tour.",
    visual: null,
  },
  {
    icon: <MapPin className="w-8 h-8 text-[#E53935]" />,
    title: 'Log Your Locations',
    description: 'Use the form at the top to add a city you\'re visiting. Set a start date and an end date. Waldo will track your travels and calculate how many days you\'ve spent in each place.',
    tip: '💡 Waldo auto-merges overlapping entries in the same city.',
  },
  {
    icon: <Calculator className="w-8 h-8 text-[#E53935]" />,
    title: 'Residency Calculator',
    description: 'Switch to the "Residency" tab to see a breakdown of your days per country. Waldo calculates rolling 183-day and 365-day windows — perfect for digital nomads tracking tax residency.',
    tip: '💡 Toggle between Global and US state-level views.',
  },
  {
    icon: <Users className="w-8 h-8 text-[#E53935]" />,
    title: 'Connect with People',
    description: 'Head to the "Connections" page to add friends, family, or colleagues. They\'ll get an email notification when you arrive somewhere new.',
    tip: '💡 You control who sees your location — public, connections only, or private.',
  },
  {
    icon: <Share2 className="w-8 h-8 text-[#E53935]" />,
    title: 'Share Your Profile',
    description: 'Go to the "Share" page to get your personal Waldo link. Share it anywhere — your email signature, bio, or newsletter — so anyone can see where you are right now.',
    tip: '💡 You can also embed a live location widget on your website.',
  },
];

export default function TutorialModal({ onClose }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-surface rounded-2xl shadow-2xl w-full max-w-md relative overflow-hidden">
        {/* Progress bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gray-100">
          <div
            className="h-full bg-[#E53935] transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Content */}
        <div className="px-8 pt-10 pb-8">
          {/* Step counter */}
          <p className="text-xs text-gray-400 font-medium mb-6">
            Step {step + 1} of {STEPS.length}
          </p>

          {/* Icon */}
          <div className="flex items-center justify-center w-16 h-16 bg-red-50 rounded-2xl mb-6 mx-auto">
            {typeof current.icon === 'string' ? (
              <span className="text-3xl">{current.icon}</span>
            ) : (
              current.icon
            )}
          </div>

          {/* Title */}
          <h2 className="text-xl font-bold text-gray-900 text-center mb-3">
            {current.title}
          </h2>

          {/* Description */}
          <p className="text-gray-500 text-sm leading-relaxed text-center mb-4">
            {current.description}
          </p>

          {/* Tip */}
          {current.tip && (
            <div className="bg-gray-50 rounded-xl px-4 py-3 text-xs text-gray-500 text-center">
              {current.tip}
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="px-8 pb-8 flex items-center justify-between gap-3">
          {step > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStep(s => s - 1)}
              className="text-gray-400"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          ) : (
            <button
              onClick={onClose}
              className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
            >
              Skip
            </button>
          )}

          <Button
            onClick={() => isLast ? onClose() : setStep(s => s + 1)}
            className="bg-[#E53935] hover:bg-[#D32F2F] text-white px-6"
          >
            {isLast ? "Let's go! 🚀" : (
              <>Next <ChevronRight className="w-4 h-4 ml-1" /></>
            )}
          </Button>
        </div>

        {/* Dot indicators */}
        <div className="flex justify-center gap-1.5 pb-6">
          {STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                i === step ? 'bg-[#E53935] w-4' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}