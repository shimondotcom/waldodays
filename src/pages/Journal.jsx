import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from "date-fns";
import { MapPin, Calendar, Lock, Globe, Image as ImageIcon, Edit3, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import LocationPhotosDialog from '../components/location/LocationPhotosDialog';
import { cn } from "@/lib/utils";

export default function Journal() {
  const [photoDialogLocation, setPhotoDialogLocation] = useState(null);
  const [editingDescriptionId, setEditingDescriptionId] = useState(null);
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const queryClient = useQueryClient();

  const { data: locations = [], isLoading } = useQuery({
    queryKey: ['myLocations'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.LocationEvent.filter(
        { created_by: user.email },
        '-start_date'
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.LocationEvent.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myLocations'] });
      setEditingDescriptionId(null);
    },
  });

  const handleLocationPhotosUpdate = (id, data) => {
    // Optimistically update the current location in the dialog
    setPhotoDialogLocation(prevLocation => {
      if (!prevLocation || prevLocation.id !== id) return prevLocation;
      return {
        ...prevLocation,
        ...data,
      };
    });
    // Trigger the actual backend update
    updateMutation.mutate({ id, data });
  };

  const handleShare = (loc) => {
    if (confirm('Share this entry with your connections? This will send a notification email.')) {
      updateMutation.mutate({ 
        id: loc.id, 
        data: { visibility: 'connections' } 
      }, {
        onSuccess: () => {
          base44.functions.invoke('sendLocationNotifications', { locationEventId: loc.id });
        }
      });
    }
  };

  const handleMakePrivate = (loc) => {
    updateMutation.mutate({ 
      id: loc.id, 
      data: { visibility: 'private' } 
    });
  };

  const handleSaveDescription = (id) => {
    updateMutation.mutate({
      id,
      data: { description: descriptionDraft, is_edited: true }
    });
  };

  const formatDate = (date) => {
    if (!date) return 'Open Ended';
    return format(parseISO(date), "MMM d, yyyy");
  };

  if (isLoading) {
    return <div className="p-8 text-center text-gray-500">Loading journal...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto py-6 px-4 space-y-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Travel Journal</h1>
        <p className="text-gray-500">Capture memories, add photos, and share your journey.</p>
      </div>

      <LocationPhotosDialog 
        location={photoDialogLocation}
        open={!!photoDialogLocation}
        onOpenChange={(open) => !open && setPhotoDialogLocation(null)}
        onUpdate={handleLocationPhotosUpdate}
      />

      {locations.length === 0 && (
        <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-200">
          <p className="text-gray-500">No locations yet. Go to the Location page to add your first stop!</p>
        </div>
      )}

      <div className="relative border-l-2 border-gray-100 space-y-12 ml-4 md:ml-8 pl-8 md:pl-12">
        {locations.map((loc) => {
          const isPrivate = loc.visibility === 'private' || !loc.visibility;
          const isEditing = editingDescriptionId === loc.id;

          return (
            <div key={loc.id} className="relative">
              {/* Timeline Dot */}
              <div className="absolute -left-[41px] md:-left-[57px] top-0 w-5 h-5 rounded-full border-4 border-white bg-[#E53935] shadow-sm" />

              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                    <Calendar className="w-4 h-4" />
                    {formatDate(loc.start_date)} - {formatDate(loc.end_date)}
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900">
                    {loc.city}
                    <span className="font-normal text-gray-500 ml-2">, {loc.country}</span>
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {isPrivate ? (
                    ((loc.description && loc.description.trim().length > 0) || (loc.images && loc.images.length > 0) || loc.image_url) ? (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleShare(loc)}
                        className="bg-gray-50 text-gray-600 border-gray-200 hover:bg-green-50 hover:text-green-700 hover:border-green-200 transition-all"
                      >
                        <Lock className="w-3 h-3 mr-2" />
                        Private
                        <span className="ml-2 text-xs opacity-50 px-1 border-l border-gray-300">Share</span>
                      </Button>
                    ) : (
                      <div className="text-gray-400 text-sm flex items-center gap-1 px-3 py-2 cursor-default select-none" title="Add a note or photo to share">
                        <Lock className="w-3 h-3" /> Private
                      </div>
                    )
                  ) : (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleMakePrivate(loc)}
                      className="bg-green-50 text-green-700 border-green-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-all"
                    >
                      <Globe className="w-3 h-3 mr-2" />
                      Shared
                      <span className="ml-2 text-xs opacity-50 px-1 border-l border-green-300">Unshare</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Photos Preview Grid */}
              <div className="mb-6">
                {loc.images?.length > 0 || loc.image_url ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2">
                    {(loc.images?.length > 0 ? loc.images : [loc.image_url]).slice(0, 3).map((url, idx) => (
                      <div key={idx} className="aspect-[4/3] rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
                        <img src={url} alt="Journal" className="w-full h-full object-cover" />
                      </div>
                    ))}
                    {((loc.images?.length || (loc.image_url ? 1 : 0)) > 3) && (
                        <div 
                            className="aspect-[4/3] rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => setPhotoDialogLocation(loc)}
                        >
                            <span className="text-gray-500 font-medium">
                                +{(loc.images?.length || 1) - 3} more
                            </span>
                        </div>
                    )}
                  </div>
                ) : null}
                
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setPhotoDialogLocation(loc)}
                  className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 p-0 h-auto font-medium"
                >
                  <ImageIcon className="w-4 h-4 mr-2" />
                  {loc.images?.length > 0 || loc.image_url ? 'Manage Photos' : 'Add Photos'}
                </Button>
              </div>

              {/* Description / Journal Entry */}
              <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                {isEditing ? (
                  <div className="space-y-3">
                    <Textarea
                      value={descriptionDraft}
                      onChange={(e) => setDescriptionDraft(e.target.value)}
                      placeholder="Write about your experience..."
                      className="min-h-[120px] text-base"
                      autoFocus
                    />
                    <div className="flex justify-end gap-2">
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => setEditingDescriptionId(null)}
                      >
                        Cancel
                      </Button>
                      <Button 
                        size="sm"
                        onClick={() => handleSaveDescription(loc.id)}
                        className="bg-[#E53935] hover:bg-[#D32F2F]"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="group relative">
                    <div 
                        className={cn(
                            "prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap min-h-[60px]",
                            !loc.description && "text-gray-400 italic"
                        )}
                    >
                        {loc.description || "No journal entry yet..."}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setDescriptionDraft(loc.description || '');
                        setEditingDescriptionId(loc.id);
                      }}
                      className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-gray-600"
                    >
                      <Edit3 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}