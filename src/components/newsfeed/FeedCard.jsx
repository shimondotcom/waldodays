import React, { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format, parseISO, formatDistanceToNow } from "date-fns";
import { X, MapPin, Calendar, ChevronRight, ChevronLeft, Lock, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function FeedCard({ 
  event, 
  user, 
  group,
  onDismiss,
  currentUser
}) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const formatDate = (date) => {
    if (!date) return 'Open Ended';
    return format(parseISO(date), "MMM d, yyyy");
  };

  const dateStr = event.updated_date || event.created_date;
  const safeDate = !dateStr.endsWith('Z') && !/[+-]\d{2}:\d{2}/.test(dateStr) 
    ? parseISO(dateStr + 'Z') 
    : parseISO(dateStr);
  const timeAgo = formatDistanceToNow(safeDate, { addSuffix: true });

  const images = event.images?.length > 0 ? event.images : (event.image_url ? [event.image_url] : []);

  const nextImage = (e) => {
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev + 1) % images.length);
  };

  const prevImage = (e) => {
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200">
      {/* Header: User and Time */}
      <div className="p-4 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10 border border-gray-100">
            <AvatarImage src={user?.avatar} />
            <AvatarFallback className="bg-gray-50 text-gray-600 font-medium">
              {user?.name?.charAt(0).toUpperCase() || '?'}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="font-semibold text-gray-900 text-sm leading-tight">
              {user?.name || event.created_by}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">
              {timeAgo}
              {event.is_edited && <span className="ml-1.5 text-gray-400">• Edited</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {group && (
             <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center border border-gray-100" title={group.name}>
              {group.icon_url ? (
                <img src={group.icon_url} alt={group.name} className="w-full h-full object-cover rounded-full" />
              ) : (
                <span className="text-sm">🌍</span>
              )}
            </div>
          )}
          {onDismiss && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDismiss(event.id)}
              className="h-8 w-8 text-gray-300 hover:text-gray-500 -mr-2"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="px-4 pb-3">
        <div className="flex items-start gap-2 mb-2">
            <MapPin className="w-4 h-4 text-[#E53935] mt-1 shrink-0" />
            <div>
                <h3 className="text-lg font-bold text-gray-900 leading-tight">
                    {event.city}
                    {event.country ? <span className="font-normal text-gray-600">, {event.country}</span> : ''}
                </h3>
                <div className="text-xs text-gray-500 flex items-center gap-1.5 mt-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(event.start_date)} - {formatDate(event.end_date)}
                </div>
            </div>
        </div>

        {event.description && (
            <div className="mt-3 text-sm text-gray-700 leading-relaxed bg-gray-50/50 p-3 rounded-lg">
                {event.description}
            </div>
        )}
      </div>

      {/* Image Carousel */}
      {images.length > 0 && (
        <div className="relative w-full aspect-[16/9] bg-gray-50 group">
          <img 
            src={images[currentImageIndex]} 
            alt={`${event.city} - Photo ${currentImageIndex + 1}`}
            className="w-full h-full object-cover"
          />
          
          {images.length > 1 && (
            <>
              <div className="absolute inset-0 flex items-center justify-between p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                    onClick={prevImage}
                    className="p-1.5 rounded-full bg-black/30 text-white hover:bg-black/50 transition-colors backdrop-blur-sm"
                >
                    <ChevronLeft className="w-4 h-4" />
                </button>
                <button 
                    onClick={nextImage}
                    className="p-1.5 rounded-full bg-black/30 text-white hover:bg-black/50 transition-colors backdrop-blur-sm"
                >
                    <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="absolute bottom-3 right-3 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm">
                {currentImageIndex + 1} / {images.length}
              </div>
            </>
          )}
        </div>
      )}
      
      {/* Footer / Actions (Optional - kept simple for now) */}
      {/* Could add Like/Comment buttons here later */}
    </div>
  );
}