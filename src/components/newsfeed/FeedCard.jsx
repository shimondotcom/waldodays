import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format, parseISO, formatDistanceToNow } from "date-fns";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function FeedCard({ 
  event, 
  user, 
  group,
  onDismiss,
  currentUser
}) {
  const formatDate = (date) => {
    if (!date) return 'Open Ended';
    return format(parseISO(date), "dd MMM yyyy");
  };

  const dateStr = event.updated_date || event.created_date;
  // Ensure UTC if timezone is missing
  const safeDate = !dateStr.endsWith('Z') && !/[+-]\d{2}:\d{2}/.test(dateStr) 
    ? parseISO(dateStr + 'Z') 
    : parseISO(dateStr);
  const timeAgo = formatDistanceToNow(safeDate, { addSuffix: true });

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        {/* User Info */}
        <div className="flex items-center gap-3">
          <Avatar className="w-12 h-12">
            <AvatarImage src={user?.avatar} />
            <AvatarFallback className="bg-gray-100 text-gray-600">
              {user?.name?.charAt(0).toUpperCase() || '?'}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="font-semibold text-gray-900">
              {user?.name || event.created_by}
            </div>
            {event.is_edited && (
              <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                Edited
              </span>
            )}
          </div>
        </div>

        {/* Group Badge & Dismiss */}
        <div className="flex items-center gap-2">
          {group && (
            <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100">
              {group.icon_url ? (
                <img src={group.icon_url} alt={group.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xl">🌍</div>
              )}
            </div>
          )}
          {onDismiss && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDismiss(event.id)}
              className="h-8 w-8 text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Event Content */}
      <div className="mt-4">
        <div className="text-sm font-medium text-gray-600">New Location Posted:</div>
        <div className="text-sm text-gray-700 mt-1">
          {formatDate(event.start_date)} - {formatDate(event.end_date)}
        </div>
        <div className="text-lg font-semibold text-gray-900 mt-1">
          {event.city}, {event.state_code ? `${event.state_code}, ` : (event.state ? `${event.state}, ` : '')}{event.country}
        </div>
        
        {/* Images Gallery */}
        {(() => {
          const images = event.images?.length > 0 ? event.images : (event.image_url ? [event.image_url] : []);
          if (images.length === 0) return null;

          if (images.length === 1) {
            return (
              <div className="mt-4 rounded-xl overflow-hidden border border-gray-100">
                <img 
                  src={images[0]} 
                  alt={`Photo from ${event.city}`}
                  className="w-full h-auto max-h-96 object-cover"
                />
              </div>
            );
          }

          return (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {images.map((url, idx) => (
                <div key={idx} className="rounded-xl overflow-hidden border border-gray-100 aspect-[4/3]">
                  <img 
                    src={url} 
                    alt={`Photo ${idx + 1} from ${event.city}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Timestamp */}
      <div className="mt-4 text-right text-sm text-[#E53935]">
        {timeAgo}
      </div>

{/* Comments removed */}
    </div>
  );
}