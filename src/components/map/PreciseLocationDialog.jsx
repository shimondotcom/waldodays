import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { X } from "lucide-react";
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Helper to create the avatar icon
const createAvatarIcon = (user) => {
  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase() || '?';
  const hasAvatar = user?.avatar;
  
  // Default profile icon SVG
  const defaultProfileSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  `;
  
  let innerContent;
  if (hasAvatar) {
    innerContent = `<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover;" />`;
  } else {
    innerContent = defaultProfileSvg;
  }
  
  const html = `
    <div style="
      position: relative;
      width: 40px;
      height: 40px;
    ">
      <div style="
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: #6B7280;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 600;
        font-size: 14px;
        overflow: hidden;
      ">
        ${innerContent}
      </div>
    </div>
  `;
  
  return L.divIcon({
    html,
    className: 'custom-avatar-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 40], // Bottom center anchor
  });
};

// Component to handle map clicks
const LocationMarker = ({ position, setPosition, icon }) => {
  useMapEvents({
    click(e) {
      setPosition(e.latlng);
    },
  });

  return position ? (
    <Marker 
      position={position} 
      icon={icon}
      draggable={true}
      eventHandlers={{
        dragend: (e) => {
          setPosition(e.target.getLatLng());
        },
      }}
    />
  ) : null;
};

export default function PreciseLocationDialog({ 
  isOpen, 
  onClose, 
  onConfirm, 
  initialLocation, 
  user,
  mapboxToken 
}) {
  const [position, setPosition] = useState(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (isOpen && initialLocation) {
      // If we have precise coordinates, use them. Otherwise use the city coordinates.
      if (initialLocation.coordinates?.lat) {
        setPosition(initialLocation.coordinates);
      } else {
        // Fallback or use logic to find center based on city if coords missing
        // For now assuming initialLocation has some coords passed from parent
        setPosition(initialLocation.coordinates || { lat: 0, lng: 0 });
      }
      // Delay map rendering slightly to ensure modal is fully open (fixes Leaflet sizing issues)
      setTimeout(() => setMapReady(true), 100);
    } else {
      setMapReady(false);
    }
  }, [isOpen, initialLocation]);

  const handleConfirm = () => {
    if (position) {
      onConfirm({
        lat: position.lat,
        lng: position.lng
      });
    }
  };

  const avatarIcon = React.useMemo(() => createAvatarIcon(user), [user]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] p-0 gap-0 overflow-hidden rounded-2xl">
        <div className="p-6 pb-0 flex items-center justify-between">
          <DialogTitle className="text-xl font-semibold">Select Precise Location</DialogTitle>
          {/* Default close button is usually there, but we can add custom if needed or rely on Dialog's default */}
        </div>

        <div className="p-6 space-y-4">
          <div className="relative w-full h-[300px] rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
            {mapReady && position && (
              <MapContainer
                center={[position.lat, position.lng]}
                zoom={13}
                style={{ height: '100%', width: '100%' }}
                zoomControl={true}
              >
                {mapboxToken && (
                  <TileLayer
                    url={`https://api.mapbox.com/styles/v1/mapbox/streets-v11/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`}
                    attribution='&copy; <a href="https://www.mapbox.com/">Mapbox</a>'
                  />
                )}
                <LocationMarker 
                  position={position} 
                  setPosition={setPosition} 
                  icon={avatarIcon}
                />
              </MapContainer>
            )}
          </div>

          <p className="text-gray-600 text-sm leading-relaxed">
            Waldo generates your approximate location for you automatically. However, you can click on the map here to set a more precise location that won't change unless you edit it.
          </p>

          <div className="flex justify-end pt-2">
            <Button 
              onClick={handleConfirm}
              className="bg-[#E53935] hover:bg-[#D32F2F] text-white px-8 rounded-lg"
            >
              Confirm
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}