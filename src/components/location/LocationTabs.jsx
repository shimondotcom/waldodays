import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, User, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createPageUrl } from '../../utils';

const tabs = [
  { id: 'location', label: 'Location', icon: MapPin },
  { id: 'residency', label: 'Residency', icon: Calendar },
  { id: 'share', label: 'Share', icon: Share2 },
];

export default function LocationTabs({ activeTab, onTabChange, user }) {
  return (
    <div className="flex items-center justify-center relative mb-4 md:mb-0">
      {/* Tabs */}
      <div className="flex items-center gap-4 md:gap-8 w-full md:w-auto justify-around md:justify-center">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "flex items-center gap-2 px-2 md:px-4 py-2 text-sm font-medium transition-all border-b-2 flex-1 md:flex-none justify-center",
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

      {/* User Avatar - Desktop (positioned absolutely to right) */}
      <Link to={createPageUrl('Profile')} className="hidden md:block absolute right-0">
        <Avatar className="w-9 h-9 border-2 border-gray-100">
          <AvatarImage src={user?.avatar} />
          <AvatarFallback className="bg-gray-100 text-gray-600">
            <User className="w-4 h-4" />
          </AvatarFallback>
        </Avatar>
      </Link>
    </div>
  );
}