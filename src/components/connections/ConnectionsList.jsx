import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, Trash2, Pencil, Mail, ArrowRight, ArrowLeft, ArrowLeftRight, MapPin, Home, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Skeleton } from "@/components/ui/skeleton";

export default function ConnectionsList({ connections, isLoading, currentUserLocation, onDelete, onEdit, onInvite, onRequestLocation, onSetHomeBase, showStatus = true }) {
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
        // Handle both raw Connection entities (PendingInvites) and processed objects (Connections)
        let displayName = connection.name || connection.connected_user_name || connection.email || connection.connected_user_email || connection.phone || connection.mobile_phone || "Unknown";
        
        if (!connection.name && connection.first_name && connection.last_name) {
          displayName = `${connection.first_name} ${connection.last_name}`;
        } else if (!connection.name && connection.first_name) {
          displayName = connection.first_name;
        }

        const displayEmail = connection.email || connection.connected_user_email;
        const displayPhone = connection.phone || connection.mobile_phone;

        const initials = displayName === "Unknown" ? "?" : displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

        // Status Icons
        // Double arrow = they are actively sharing travel updates back with you
        // Single arrow = you are sharing with them only
        // Home base alone does NOT trigger the double arrow (shown separately via Home icon in location text)
        const SharingIcon = () => {
            if (!showStatus) return null;
            if (connection.sharing_with_me) {
                const expiresAt = connection.current_location?.expires_at;
                const tooltip = expiresAt
                    ? `Sharing location with each other (their share expires ${expiresAt})`
                    : "Sharing location with each other";
                return <div className="bg-green-50 border border-green-200 rounded-full p-1.5" title={tooltip}><ArrowLeftRight className="w-4 h-4 text-green-600" /></div>;
            }
            if (connection.sharing_with_them) {
                return <div className="bg-blue-50 border border-blue-200 rounded-full p-1.5" title="You are sharing your location with them"><ArrowRight className="w-4 h-4 text-blue-500" /></div>;
            }
            return null;
        };

        return (
          <div 
            key={connection.id}
            className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-4 relative">
              <div className="relative">
                  <Avatar className="w-12 h-12">
                    <AvatarImage src={connection.connected_user_avatar || connection.avatar} />
                    <AvatarFallback className="bg-[#E53935] text-white font-semibold">
                        {initials}
                    </AvatarFallback>
                  </Avatar>
                  {showStatus && (connection.sharing_with_them || connection.sharing_with_me) && (
                      <div className="absolute -bottom-2 -right-2 shadow-sm z-10">
                          <SharingIcon />
                      </div>
                  )}
              </div>
              
              <div>
                <div className="font-medium text-gray-900">
                  {displayName}
                </div>
                {displayEmail && (
                  <div className="text-xs text-gray-500 mb-0.5">
                    {displayEmail}
                  </div>
                )}
                {displayPhone && (
                  <div className="text-xs text-gray-500 mb-0.5">
                    {displayPhone}
                  </div>
                )}
                {connection.current_location ? (
                  <div className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                    {connection.current_location.is_home_base
                      ? <Home className="w-3 h-3 text-[#E53935] flex-shrink-0" />
                      : <MapPin className="w-3 h-3 text-gray-400 flex-shrink-0" />
                    }
                    {connection.current_location.city}{connection.current_location.state ? `, ${connection.current_location.state}` : ''}, {connection.current_location.country}
                  </div>
                ) : connection.home_base_status === 'pending' ? (
                  <div className="text-xs text-amber-500 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" /> Home base request pending
                  </div>
                ) : (
                  <div className="text-sm text-gray-400 mt-0.5">No location yet</div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {!connection.invited && connection.connected_user_email && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50"
                  onClick={() => onInvite && onInvite(connection)}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Invite
                </Button>
              )}
              {distance && (
                <div className="text-sm text-gray-500">
                  {formatDistance(distance)}
                </div>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-gray-600">
                    <Settings className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem 
                    onClick={() => onEdit && onEdit(connection)}
                  >
                    <Pencil className="w-4 h-4 mr-2" />
                    Edit Connection
                  </DropdownMenuItem>
                  {!String(connection.id).startsWith('incoming_') && (
                    <DropdownMenuItem
                      onClick={() => onSetHomeBase && onSetHomeBase(connection)}
                    >
                      <Home className="w-4 h-4 mr-2" />
                      Set Home Base
                    </DropdownMenuItem>
                  )}
                  {(connection.email || connection.connected_user_email) && (
                    <DropdownMenuItem
                      onClick={() => onRequestLocation && onRequestLocation(connection)}
                    >
                      <Mail className="w-4 h-4 mr-2" />
                      Request Home Base
                    </DropdownMenuItem>
                  )}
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
            </div>
        );
      })}
    </div>
  );
}