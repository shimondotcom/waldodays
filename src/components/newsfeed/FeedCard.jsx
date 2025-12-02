import React, { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format, parseISO, formatDistanceToNow } from "date-fns";
import { X, MapPin, Calendar, ChevronRight, ChevronLeft, Lock, Globe, Map as MapIcon, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPageUrl } from "@/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function FeedCard({ 
  type = 'location', // 'location' | 'place' | 'connection_group'
  data, 
  user, 
  onDismiss
}) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showConnectionsDialog, setShowConnectionsDialog] = useState(false);

  const formatDate = (date) => {
    if (!date) return 'Open Ended';
    return format(parseISO(date), "MMM d, yyyy");
  };

  const getTimestamp = () => {
    let dateStr;
    if (type === 'location') dateStr = data.updated_date || data.created_date;
    else if (type === 'place') dateStr = data.created_date;
    else if (type === 'connection_group') dateStr = data.date;
    
    if (!dateStr) return '';
    const safeDate = !dateStr.endsWith('Z') && !/[+-]\d{2}:\d{2}/.test(dateStr) 
      ? parseISO(dateStr + 'Z') 
      : parseISO(dateStr);
    return formatDistanceToNow(safeDate, { addSuffix: true });
  };

  const renderContent = () => {
    if (type === 'location') {
      const images = data.images?.length > 0 ? data.images : (data.image_url ? [data.image_url] : []);
      return (
        <>
           <div className="px-4 pb-3">
            <div className="flex items-start gap-2 mb-2">
                <MapPin className="w-4 h-4 text-[#E53935] mt-1 shrink-0" />
                <div>
                    <h3 className="text-lg font-bold text-gray-900 leading-tight">
                        {data.city}
                        {data.country ? <span className="font-normal text-gray-600">, {data.country}</span> : ''}
                    </h3>
                    <div className="text-xs text-gray-500 flex items-center gap-1.5 mt-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(data.start_date)} - {formatDate(data.end_date)}
                    </div>
                </div>
            </div>

            {data.description && (
                <div className="mt-3 text-sm text-gray-700 leading-relaxed bg-gray-50/50 p-3 rounded-lg">
                    {data.description}
                </div>
            )}
          </div>

          {images.length > 0 && (
            <div className="relative w-full aspect-[16/9] bg-gray-50 group">
              <img 
                src={images[currentImageIndex]} 
                alt={`${data.city} - Photo ${currentImageIndex + 1}`}
                className="w-full h-full object-cover"
              />
              {images.length > 1 && (
                <>
                  <div className="absolute inset-0 flex items-center justify-between p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                        onClick={(e) => { e.stopPropagation(); setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length); }}
                        className="p-1.5 rounded-full bg-black/30 text-white hover:bg-black/50 transition-colors backdrop-blur-sm"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button 
                        onClick={(e) => { e.stopPropagation(); setCurrentImageIndex((prev) => (prev + 1) % images.length); }}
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
        </>
      );
    }

    if (type === 'place') {
      return (
        <div className="px-4 pb-4">
          <div className="flex gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
             {data.image_url ? (
                 <img src={data.image_url} alt={data.name} className="w-20 h-20 object-cover rounded-lg" />
             ) : (
                 <div className="w-20 h-20 bg-gray-200 rounded-lg flex items-center justify-center">
                     <MapIcon className="w-8 h-8 text-gray-400" />
                 </div>
             )}
             <div>
                 <div className="text-xs font-medium text-[#E53935] uppercase tracking-wider mb-1">Added a new place</div>
                 <h3 className="font-bold text-gray-900">{data.name}</h3>
                 <p className="text-sm text-gray-600">{data.city}, {data.country}</p>
                 {data.rating && (
                     <div className="mt-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full w-fit font-medium">
                         ★ {data.rating} / 10
                     </div>
                 )}
             </div>
          </div>
        </div>
      );
    }

    if (type === 'connection_group') {
      const count = data.connections.length;
      const firstFew = data.connections.slice(0, 3);
      
      return (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-3 p-4 bg-blue-50/50 rounded-xl border border-blue-100">
             <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                <UserPlus className="w-5 h-5" />
             </div>
             <div>
                <h3 className="text-sm font-medium text-gray-900">
                    {count === 1 ? 'Connected with a new friend' : `Added ${count} new connections`}
                </h3>
                <div className="flex items-center mt-2 -space-x-2 overflow-hidden">
                    {firstFew.map(conn => (
                       <a key={conn.id} href={createPageUrl('UserProfile') + `?userId=${conn.connected_user_email}`}>
                           <Avatar className="inline-block w-6 h-6 ring-2 ring-white hover:scale-110 transition-transform">
                               <AvatarImage src={conn.connected_user_avatar} />
                               <AvatarFallback className="bg-gray-200 text-[10px]">
                                   {conn.connected_user_name?.charAt(0) || '?'}
                               </AvatarFallback>
                           </Avatar>
                       </a>
                    ))}
                    {count > 3 && (
                       <div className="flex items-center justify-center w-6 h-6 text-[10px] font-medium text-white bg-gray-400 border-2 border-white rounded-full hover:bg-gray-500">
                           +{count - 3}
                       </div>
                    )}
                    </div>
                    <div className="mt-2">
                    <Button 
                        variant="link" 
                        size="sm" 
                        className="h-auto p-0 text-xs text-blue-600"
                        onClick={() => setShowConnectionsDialog(true)}
                    >
                       See all {count} connections
                    </Button>
                    </div>
                    </div>
                    </div>
                    </div>
                    );
                    }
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
            <a href={createPageUrl('UserProfile') + `?userId=${user?.email}`} className="font-semibold text-gray-900 text-sm leading-tight hover:underline">
              {user?.name || 'Unknown User'}
            </a>
            <div className="text-xs text-gray-500 mt-0.5">
              {getTimestamp()}
              {type === 'location' && data.is_edited && <span className="ml-1.5 text-gray-400">• Edited</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onDismiss && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDismiss()}
              className="h-8 w-8 text-gray-300 hover:text-gray-500 -mr-2"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {renderContent()}

      {/* Connections List Dialog */}
      {type === 'connection_group' && (
          <Dialog open={showConnectionsDialog} onOpenChange={setShowConnectionsDialog}>
              <DialogContent className="sm:max-w-[425px]">
                  <DialogHeader>
                      <DialogTitle>New Connections</DialogTitle>
                  </DialogHeader>
                  <div className="max-h-[60vh] overflow-y-auto pr-2 space-y-3 mt-2">
                      {data.connections.map(conn => (
                          <div key={conn.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50">
                              <div className="flex items-center gap-3">
                                  <a href={createPageUrl('UserProfile') + `?userId=${conn.connected_user_email}`}>
                                      <Avatar className="h-10 w-10 border border-gray-100">
                                          <AvatarImage src={conn.connected_user_avatar} />
                                          <AvatarFallback>{conn.connected_user_name?.charAt(0)}</AvatarFallback>
                                      </Avatar>
                                  </a>
                                  <div>
                                      <a 
                                          href={createPageUrl('UserProfile') + `?userId=${conn.connected_user_email}`}
                                          className="font-medium text-gray-900 hover:underline block"
                                      >
                                          {conn.connected_user_name}
                                      </a>
                                      <span className="text-xs text-gray-500">
                                          {conn.mutual_count ? `${conn.mutual_count} mutual friends` : 'Connected recently'}
                                      </span>
                                  </div>
                              </div>
                              <Button variant="ghost" size="icon" asChild>
                                  <a href={createPageUrl('UserProfile') + `?userId=${conn.connected_user_email}`}>
                                      <ChevronRight className="w-4 h-4 text-gray-400" />
                                  </a>
                              </Button>
                          </div>
                      ))}
                  </div>
              </DialogContent>
          </Dialog>
      )}
    </div>
  );
}