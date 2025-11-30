import React, { useState } from 'react';
import { format, differenceInDays, parseISO, isWithinInterval, isAfter, addDays, subDays } from "date-fns";
import { Pencil, AlertTriangle, Image as ImageIcon, Images, Share2, Lock, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import LocationPhotosDialog from './LocationPhotosDialog';

export default function LocationsTable({ 
  locations, 
  onEdit,
  onImageUpdate,
  onShare,
  showSharedWith = true 
}) {
  const [sharingId, setSharingId] = useState(null);

  const handleShareClick = async (loc) => {
    setSharingId(loc.id);
    try {
      await onShare(loc);
    } catch (e) {
      console.error("Share failed", e);
    } finally {
      setSharingId(null);
    }
  };
  const [photoDialogLocation, setPhotoDialogLocation] = useState(null);

  const handlePhotoUpdate = async (id, data) => {
    if (onImageUpdate) {
      // We pass the data object directly since onImageUpdate in parent might expect (id, url) or (id, data)
      // Based on previous usage it was (id, url). Let's see how parent uses it.
      // Parent: onImageUpdate={(id, url) => updateMutation.mutate({ id, data: { image_url: url, is_edited: true } })}
      // We need to change how parent handles it, or adapt here.
      // Better to adapt parent, but here we can try to be compatible if parent changes signature.
      // Let's assume parent will be updated to accept (id, data) or we can pass a special object.
      // Actually, for cleaner code, let's just call onImageUpdate(id, data) and update parent.
      await onImageUpdate(id, data);
    }
  };

  const calculateDuration = (start, end) => {
    if (!end) {
      const days = differenceInDays(new Date(), parseISO(start)) + 1;
      return `${days} days`;
    }
    const days = differenceInDays(parseISO(end), parseISO(start)) + 1;
    return days === 1 ? '1 day' : `${days} days`;
  };

  const isCurrentTrip = (start, end) => {
    const today = new Date();
    const startDate = parseISO(start);
    if (!end) {
      return isAfter(today, startDate) || format(today, 'yyyy-MM-dd') === start;
    }
    return isWithinInterval(today, { start: startDate, end: parseISO(end) });
  };

  const formatDate = (date) => {
    if (!date) return 'Open Ended';
    return format(parseISO(date), "dd MMM ''yy");
  };

  if (!locations || locations.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No locations posted yet. Start by posting where you are!
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl overflow-hidden border border-gray-100">
      {/* Desktop Header */}
      <div className="hidden md:grid grid-cols-14 gap-4 px-6 py-3 bg-[#E53935] text-white text-sm font-medium">
        <div className="col-span-2">Start</div>
        <div className="col-span-2">Duration</div>
        <div className="col-span-2">End</div>
        <div className="col-span-2">City</div>
        <div className="col-span-2">Country</div>
        <div className="col-span-2 text-center">Visibility</div>
        <div className="col-span-2 text-right">Actions</div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 bg-[#E53935] text-white text-sm font-medium">
        <div className="col-span-5">Dates</div>
        <div className="col-span-7">City</div>
      </div>

      {/* Rows */}
      <LocationPhotosDialog 
        location={photoDialogLocation}
        open={!!photoDialogLocation}
        onOpenChange={(open) => !open && setPhotoDialogLocation(null)}
        onUpdate={handlePhotoUpdate}
      />

      <div className="divide-y divide-gray-50">
        {locations.map((loc, index) => {
          const isCurrent = isCurrentTrip(loc.start_date, loc.end_date);
          const nextLoc = locations[index + 1];
          let gapElement = null;

          if (nextLoc && nextLoc.end_date) {
             const currentStart = parseISO(loc.start_date);
             const prevEnd = parseISO(nextLoc.end_date);
             const diff = differenceInDays(currentStart, prevEnd);
        
             if (diff > 1) {
                const gapStart = addDays(prevEnd, 1);
                const gapEnd = subDays(currentStart, 1);
                
                gapElement = (
                  <div className="bg-yellow-50 border-y border-yellow-100 px-6 py-2 flex items-center justify-center gap-2 text-sm text-yellow-800">
                    <AlertTriangle className="w-4 h-4 text-yellow-600" />
                    <span>Missing location data between <strong>{format(gapStart, "d MMM")}</strong> and <strong>{format(gapEnd, "d MMM")}</strong></span>
                  </div>
                );
             }
          }
          
          return (
            <React.Fragment key={loc.id}>
              {/* Desktop Row */}
              <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-gray-50 transition-colors">
                <div className="col-span-2 text-sm text-gray-700">
                  {formatDate(loc.start_date)}
                </div>
                <div className="col-span-2">
                  <Badge 
                    variant="outline" 
                    className={isCurrent 
                      ? "bg-green-50 text-green-700 border-green-200" 
                      : "bg-gray-50 text-gray-600 border-gray-200"
                    }
                  >
                    {calculateDuration(loc.start_date, loc.end_date)}
                  </Badge>
                </div>
                <div className="col-span-2 text-sm text-gray-700">
                  {formatDate(loc.end_date)}
                </div>
                <div className="col-span-2 text-sm text-gray-900 font-medium">
                  {loc.city}{loc.state_code ? `, ${loc.state_code}` : (loc.state ? `, ${loc.state}` : '')}
                </div>
                <div className="col-span-2 text-sm text-gray-700">
                  {loc.country}
                </div>
                <div className="col-span-2 flex justify-center">
                   {loc.visibility === 'private' ? (
                      onShare ? (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-7 text-xs gap-1 text-blue-600 border-blue-200 hover:bg-blue-50"
                          onClick={() => handleShareClick(loc)}
                          disabled={sharingId === loc.id}
                        >
                          {sharingId === loc.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Share2 className="w-3 h-3" />}
                          Share
                        </Button>
                      ) : (
                        <Badge variant="secondary" className="flex items-center gap-1 text-xs text-gray-500 bg-gray-100 font-normal">
                          <Lock className="w-3 h-3" /> Private
                        </Badge>
                      )
                   ) : (
                      <Badge variant="outline" className="flex items-center gap-1 text-xs text-green-600 border-green-200 font-normal">
                        <Globe className="w-3 h-3" /> Shared
                      </Badge>
                   )}
                </div>
                <div className="col-span-2 flex items-center justify-end gap-2">
                  {showSharedWith && loc.shared_with?.length > 0 && (
                    <div className="flex -space-x-2 mr-2">
                      {loc.shared_with.slice(0, 3).map((userId, i) => (
                        <Avatar key={i} className="w-6 h-6 border-2 border-white">
                          <AvatarFallback className="text-xs bg-gray-100">
                            {userId.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPhotoDialogLocation(loc)}
                    className={`h-8 w-8 hover:text-blue-600 ${(loc.images?.length > 0 || loc.image_url) ? 'text-blue-500' : 'text-gray-400'}`}
                  >
                    {(loc.images?.length > 1) ? (
                      <Images className="h-4 w-4" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(loc)}
                    className="h-8 w-8 text-gray-400 hover:text-[#E53935]"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Mobile Row */}
              <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-gray-50 transition-colors">
                <div className="col-span-5 flex items-stretch gap-2">
                  {/* Green line indicator for active location */}
                  <div className={`w-0.5 rounded-full ${isCurrent ? 'bg-green-500' : 'bg-transparent'}`} />
                  <div className="flex flex-col text-sm text-gray-700">
                    <span>{formatDate(loc.end_date)}</span>
                    <span>{formatDate(loc.start_date)}</span>
                  </div>
                </div>
                <div className="col-span-5 text-sm text-gray-900 font-medium">
                  {loc.city}{loc.state_code ? `, ${loc.state_code}` : (loc.state ? `, ${loc.state}` : '')}
                  
                   <div className="mt-1 md:hidden">
                     {loc.visibility === 'private' ? (
                        onShare ? (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-6 px-2 text-[10px] gap-1 text-blue-600 border-blue-200 hover:bg-blue-50"
                            onClick={() => handleShareClick(loc)}
                            disabled={sharingId === loc.id}
                          >
                            {sharingId === loc.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Share2 className="w-3 h-3" />}
                            Share
                          </Button>
                        ) : (
                          <Badge variant="secondary" className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0 text-gray-500 bg-gray-100 font-normal">
                            <Lock className="w-3 h-3" /> Private
                          </Badge>
                        )
                     ) : (
                        <Badge variant="outline" className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0 text-green-600 border-green-200 font-normal">
                          <Globe className="w-3 h-3" /> Shared
                        </Badge>
                     )}
                   </div>
                </div>
                <div className="col-span-2 flex justify-end">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPhotoDialogLocation(loc)}
                    className={`h-8 w-8 ${(loc.images?.length > 0 || loc.image_url) ? 'text-blue-500' : 'text-gray-400'}`}
                  >
                     {(loc.images?.length > 1) ? (
                      <Images className="h-4 w-4" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(loc)}
                    className="h-8 w-8 text-gray-400"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              {/* Gap Banner */}
              {gapElement}
            </React.Fragment>
          );
        })}
      </div>

    </div>
  );
}