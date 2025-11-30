import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Skeleton } from "@/components/ui/skeleton";

export default function ConnectionsList({ connections, isLoading, currentUserLocation, onDelete }) {
  // Calculate distance between two coordinates
  const calculateDistance = (lat1, lng1, lat2, lng2) => {
    if (!lat1 || !lng1 || !lat2 || !lng2) return null;
    const R = 3959; // Earth's radius in miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return Math.round(R * c);
  };

  const formatDistance = (miles) => {
    if (!miles) return null;
    return `${miles.toLocaleString()} mi`;
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-4">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (!connections || connections.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No connections yet. Add people to see them here!
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
      {connections.map((connection) => {
        const distance = calculateDistance(
          currentUserLocation?.lat,
          currentUserLocation?.lng,
          connection.location?.lat,
          connection.location?.lng
        );

        // Determine display name
        let displayName = connection.connected_user_name || connection.connected_user_email || connection.mobile_phone || "Unknown";
        if (connection.first_name && connection.last_name) {
          displayName = `${connection.first_name} ${connection.last_name}`;
        } else if (connection.first_name) {
          displayName = connection.first_name;
        }

        const initials = displayName === "Unknown" ? "?" : displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

        return (
          <div 
            key={connection.id}
            className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={connection.connected_user_avatar} />
                  <AvatarFallback className="bg-[#E53935] text-white font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="absolute -bottom-1 -right-1 w-5 h-5 bg-gray-100 rounded-full flex items-center justify-center border border-white hover:bg-gray-200 transition-colors">
                      <Settings className="w-3 h-3 text-gray-500" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem 
                      className="text-red-600 focus:text-red-600 focus:bg-red-50"
                      onClick={() => onDelete && onDelete(connection.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Connection
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              
              <div>
                <div className="font-medium text-gray-900">
                  {displayName}
                </div>
                {connection.mobile_phone && (
                  <div className="text-xs text-gray-500 mb-0.5">
                    {connection.mobile_phone}
                  </div>
                )}
                <div className="text-sm text-gray-500">
                  {connection.current_location 
                    ? `${connection.current_location.city}, ${connection.current_location.country}`
                    : 'No location posted'
                  }
                </div>
              </div>
            </div>

            {distance && (
              <div className="text-sm text-gray-500">
                {formatDistance(distance)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}