import React from 'react';
import { MapPin, Upload, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { id: 'location', label: 'Location', icon: MapPin },
  { id: 'share', label: 'Share', icon: Upload },
  { id: 'residency', label: 'Residency', icon: Calendar },
];

export default function LocationTabs({ activeTab, onTabChange }) {
  return (
    <div className="flex items-center justify-center gap-8">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all border-b-2",
            activeTab === tab.id
              ? "text-[#E53935] border-[#E53935]"
              : "text-gray-500 border-transparent hover:text-gray-700"
          )}
        >
          <tab.icon className="w-4 h-4" />
          {tab.label}
        </button>
      ))}
    </div>
  );
}