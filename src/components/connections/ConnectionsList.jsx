import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, Trash2, Pencil, Mail, ArrowRight, ArrowLeft, ArrowLeftRight, MapPin, Home, Clock } from "lucide-react";
import { untilLabel } from '../../../supabase/functions/_shared/whereAreYou.js';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from '@/hooks/use-mobile';

export default function ConnectionsList({ connections, isLoading, currentUserLocation, onDelete, onEdit, onInvite, onRequestLocation, onSetHomeBase, showStatus = true }) {
  const isMobile = useIsMobile();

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
      <div className="bg-surface rounded-xl border border-gray-100 divide-y divide-gray-50">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between px-4 py-4 md:px-6">
            <div className="flex items-center gap-3 md:gap-4">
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
    <div className="bg-surface rounded-xl border border-gray-100 divide-y divide-gray-50">
      {connections.map((connection) => {
        const distance = calculateDistance(
          currentUserLocation?.lat,
          currentUserLocation?.lng,
          connection.location?.lat,
          connection.location?.lng
        );

        // Determine display name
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

        // Action menu content (reused for both DropdownMenu and Drawer)
        const ActionMenuContent = ({ closeMenu }) => (
          <>
            <div 
              className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-gray-50 min-h-[44px]"
              onClick={() => {
                closeMenu?.();
                onEdit && onEdit(connection);
              }}
            >
              <Pencil className="w-4 h-4 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Edit Connection</span>
            </div>
            {!String(connection.id).startsWith('incoming_') && (
              <div 
                className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-gray-50 min-h-[44px]"
                onClick={() => {
                  closeMenu?.();
                  onSetHomeBase && onSetHomeBase(connection);
                }}
              >
                <Home className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">Set Home Base</span>
              </div>
            )}
            {(connection.email || connection.connected_user_email) && (
              <div 
                className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-gray-50 min-h-[44px]"
                onClick={() => {
                  closeMenu?.();
                  onRequestLocation && onRequestLocation(connection);
                }}
              >
                <Mail className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">Ask &ldquo;Where are you?&rdquo;</span>
              </div>
            )}
            <div 
              className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-red-50 min-h-[44px]"
              onClick={() => {
                closeMenu?.();
                onDelete && onDelete(connection.id);
              }}
            >
              <Trash2 className="w-4 h-4 text-red-600" />
              <span className="text-sm font-medium text-red-600">Delete Connection</span>
            </div>
          </>
        );

        return (
          <div 
            key={connection.id}
            className="flex items-center justify-between px-4 py-4 md:px-6 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3 md:gap-4 relative">
              <div className="relative">
                  <Avatar className="w-10 h-10 md:w-12 md:h-12">
                    <AvatarImage src={connection.connected_user_avatar || connection.avatar} />
                    <AvatarFallback className="bg-brand text-white font-semibold">
                        {initials}
                    </AvatarFallback>
                  </Avatar>
                  {showStatus && (connection.sharing_with_them || connection.sharing_with_me) && (
                      <div className="absolute -bottom-2 -right-2 shadow-sm z-10">
                          <SharingIcon />
                      </div>
                  )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="font-medium text-gray-900 text-sm md:text-base truncate">
                  {displayName}
                </div>
                {displayEmail && (
                  <div className="text-xs text-gray-500 mb-0.5 truncate">
                    {displayEmail}
                  </div>
                )}
                {['bounced', 'complained'].includes((connection.connection_obj || connection).email_status) && (
                  <div className="text-xs text-amber-700 mb-0.5">
                    {(connection.connection_obj || connection).email_status === 'bounced'
                      ? 'Emails to this address bounce. Edit it to start sending again.'
                      : 'This address reported Waldo emails as spam, so it no longer gets them.'}
                  </div>
                )}
                {displayPhone && (
                  <div className="text-xs text-gray-500 mb-0.5 truncate">
                    {displayPhone}
                  </div>
                )}
                {connection.current_location ? (
                  <div className="text-xs md:text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                    {connection.current_location.is_home_base
                      ? <Home className="w-3 h-3 text-brand flex-shrink-0" />
                      : <MapPin className="w-3 h-3 text-gray-400 flex-shrink-0" />
                    }
                    <span className="truncate">
                      {connection.current_location.city}{connection.current_location.state ? `, ${connection.current_location.state}` : ''}, {connection.current_location.country}
                      {connection.current_location.until && <span className="text-gray-400"> · {untilLabel(connection.current_location.until)}</span>}
                    </span>
                  </div>
                ) : connection.home_base_status === 'pending' ? (
                  <div className="text-xs text-amber-600 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" /> Asked where they are
                  </div>
                ) : (
                  <div className="text-xs md:text-sm text-gray-400 mt-0.5">No location yet</div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 md:gap-3">
              {!connection.invited && connection.connected_user_email && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 w-9 md:h-8 md:w-auto md:gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50 px-0 md:px-3"
                  onClick={() => onInvite && onInvite(connection)}
                >
                  <Mail className="w-4 h-4" />
                  <span className="hidden md:inline">Invite</span>
                </Button>
              )}
              {distance && (
                <div className="text-xs md:text-sm text-gray-500 hidden md:block">
                  {formatDistance(distance)}
                </div>
              )}
              
              {/* Mobile: Drawer, Desktop: DropdownMenu */}
              {isMobile ? (
                <Drawer>
                  <DrawerTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-gray-400 hover:text-gray-600">
                      <Settings className="w-5 h-5" />
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent>
                    <DrawerHeader className="text-left">
                      <DrawerTitle className="text-base">{displayName}</DrawerTitle>
                    </DrawerHeader>
                    <div className="px-4 pb-4">
                      <ActionMenuContent closeMenu={() => {}} />
                    </div>
                    <DrawerFooter className="border-t pt-2">
                      <DrawerClose asChild>
                        <Button variant="outline" className="w-full h-11">Close</Button>
                      </DrawerClose>
                    </DrawerFooter>
                  </DrawerContent>
                </Drawer>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-gray-400 hover:text-gray-600">
                      <Settings className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem 
                      onClick={() => onEdit && onEdit(connection)}
                      className="min-h-[36px]"
                    >
                      <Pencil className="w-4 h-4 mr-2" />
                      Edit Connection
                    </DropdownMenuItem>
                    {!String(connection.id).startsWith('incoming_') && (
                      <DropdownMenuItem
                        onClick={() => onSetHomeBase && onSetHomeBase(connection)}
                        className="min-h-[36px]"
                      >
                        <Home className="w-4 h-4 mr-2" />
                        Set Home Base
                      </DropdownMenuItem>
                    )}
                    {(connection.email || connection.connected_user_email) && (
                      <DropdownMenuItem
                        onClick={() => onRequestLocation && onRequestLocation(connection)}
                        className="min-h-[36px]"
                      >
                        <Mail className="w-4 h-4 mr-2" />
                        Ask &ldquo;Where are you?&rdquo;
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem 
                      className="text-red-600 focus:text-red-600 focus:bg-red-50 min-h-[36px]"
                      onClick={() => onDelete && onDelete(connection.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Connection
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}