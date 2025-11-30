import React from 'react';
import { createPageUrl } from '../utils';
import { Button } from "@/components/ui/button";
import { Search, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white relative overflow-hidden">
      {/* Waldo Stripes Background */}
      <div className="absolute inset-0 z-0 opacity-10" 
        style={{
            backgroundImage: 'repeating-linear-gradient(0deg, #E53935, #E53935 40px, #ffffff 40px, #ffffff 80px)'
        }}
      />
      
      <div className="relative z-10 max-w-md w-full px-6 text-center">
        <div className="bg-white/90 backdrop-blur-sm p-8 rounded-3xl shadow-2xl border-4 border-[#E53935]">
            <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                <Search className="w-12 h-12 text-[#E53935]" />
            </div>
            
            <h1 className="text-8xl font-black text-[#E53935] mb-2 tracking-tighter drop-shadow-sm">404</h1>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Where's this page?</h2>
            
            <p className="text-gray-600 mb-8 text-lg leading-relaxed">
                We've looked everywhere—in the crowd, on the beach, even in space—but we can't find the page you're looking for.
            </p>
            
            <div className="space-y-3">
                <Button 
                    onClick={() => window.location.href = createPageUrl('Location')}
                    className="w-full bg-[#E53935] hover:bg-[#D32F2F] text-white h-12 text-lg rounded-xl shadow-lg shadow-red-200 transition-all hover:scale-105"
                >
                    <Home className="w-5 h-5 mr-2" />
                    Back to Safety
                </Button>
                
                <Button 
                    variant="ghost"
                    onClick={() => window.history.back()}
                    className="w-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 h-12 rounded-xl"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Go Back
                </Button>
            </div>
        </div>
        
        <div className="mt-8 text-center">
             <p className="text-sm font-medium text-gray-500 bg-white/80 inline-block px-4 py-1 rounded-full">
                Unlock your world • Waldo
             </p>
        </div>
      </div>
    </div>
  );
}