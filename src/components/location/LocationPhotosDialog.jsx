import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, Plus, Loader2, Image as ImageIcon, Trash2 } from "lucide-react";
import { base44 } from '@/api/base44Client';

export default function LocationPhotosDialog({ location, open, onOpenChange, onUpdate }) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Normalize images from both fields
  const images = location?.images || [];
  if (images.length === 0 && location?.image_url) {
    images.push(location.image_url);
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const newImages = [...images, file_url];
      
      // Update both fields to keep them in sync (image_url gets the first one)
      await onUpdate(location.id, {
        images: newImages,
        image_url: newImages[0] || null,
        is_edited: true
      });
    } catch (error) {
      console.error("Upload failed", error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (indexToDelete) => {
    const newImages = images.filter((_, index) => index !== indexToDelete);
    
    await onUpdate(location.id, {
      images: newImages,
      image_url: newImages[0] || null, // Update primary image to new first image or null
      is_edited: true
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Photos - {location?.city}</DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
          {images.map((url, index) => (
            <div key={index} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
              <img src={url} alt={`Location photo ${index + 1}`} className="w-full h-full object-cover" />
              <button
                onClick={() => handleDelete(index)}
                className="absolute top-2 right-2 p-1.5 bg-white/90 hover:bg-white text-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          
          {/* Add Button */}
          <div 
            onClick={() => !isUploading && fileInputRef.current?.click()}
            className="aspect-square rounded-lg border-2 border-dashed border-gray-300 hover:border-gray-400 bg-gray-50 hover:bg-gray-100 transition-colors flex flex-col items-center justify-center cursor-pointer text-gray-500"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
              disabled={isUploading}
            />
            {isUploading ? (
              <Loader2 className="w-6 h-6 animate-spin mb-2" />
            ) : (
              <Plus className="w-8 h-8 mb-2 text-gray-400" />
            )}
            <span className="text-sm font-medium">Add Photo</span>
          </div>
        </div>
        
        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}