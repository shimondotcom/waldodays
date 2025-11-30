import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import PreciseLocationDialog from './PreciseLocationDialog';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Search, Clock, Calendar as CalendarIcon } from 'lucide-react';
import LocationSearchInput from "@/components/location/LocationSearchInput";
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const MapController = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo([center.lat, center.lng], 10, {
        duration: 1.5
      });
    }
  }, [center, map]);
  return null;
};

// City coordinates lookup (simplified)
const CITY_COORDS = {
  'Tel Aviv-Yafo, Israel': { lat: 32.0853, lng: 34.7818 },
  'Tel Aviv, Israel': { lat: 32.0853, lng: 34.7818 },
  'Jerusalem, Israel': { lat: 31.7683, lng: 35.2137 },
  'New York, US': { lat: 40.7128, lng: -74.0060 },
  'New York, United States': { lat: 40.7128, lng: -74.0060 },
  'Miami Beach, US': { lat: 25.7907, lng: -80.1300 },
  'Miami, US': { lat: 25.7617, lng: -80.1918 },
  'Lisbon, Portugal': { lat: 38.7223, lng: -9.1393 },
  'Comporta, Portugal': { lat: 38.3825, lng: -8.7936 },
  'Tulum, Mexico': { lat: 20.2114, lng: -87.4654 },
  'London, UK': { lat: 51.5074, lng: -0.1278 },
  'London, United Kingdom': { lat: 51.5074, lng: -0.1278 },
  'Paris, France': { lat: 48.8566, lng: 2.3522 },
  'Berlin, Germany': { lat: 52.5200, lng: 13.4050 },
  'Los Angeles, US': { lat: 34.0522, lng: -118.2437 },
  'San Francisco, US': { lat: 37.7749, lng: -122.4194 },
  'Austin, US': { lat: 30.2672, lng: -97.7431 },
  'San Diego, US': { lat: 32.7157, lng: -117.1611 },
  'Chicago, US': { lat: 41.8781, lng: -87.6298 },
  'Seattle, US': { lat: 47.6062, lng: -122.3321 },
  'Boston, US': { lat: 42.3601, lng: -71.0589 },
  'Denver, US': { lat: 39.7392, lng: -104.9903 },
  'Atlanta, US': { lat: 33.7490, lng: -84.3880 },
  'Houston, US': { lat: 29.7604, lng: -95.3698 },
  'Dallas, US': { lat: 32.7767, lng: -96.7970 },
  'Phoenix, US': { lat: 33.4484, lng: -112.0740 },
  'Philadelphia, US': { lat: 39.9526, lng: -75.1652 },
  'San Antonio, US': { lat: 29.4241, lng: -98.4936 },
  'Toronto, Canada': { lat: 43.6532, lng: -79.3832 },
  'Vancouver, Canada': { lat: 49.2827, lng: -123.1207 },
  'Montreal, Canada': { lat: 45.5017, lng: -73.5673 },
  'Mexico City, Mexico': { lat: 19.4326, lng: -99.1332 },
  'Buenos Aires, Argentina': { lat: -34.6037, lng: -58.3816 },
  'Sao Paulo, Brazil': { lat: -23.5505, lng: -46.6333 },
  'Rio de Janeiro, Brazil': { lat: -22.9068, lng: -43.1729 },
  'Madrid, Spain': { lat: 40.4168, lng: -3.7038 },
  'Barcelona, Spain': { lat: 41.3851, lng: 2.1734 },
  'Rome, Italy': { lat: 41.9028, lng: 12.4964 },
  'Milan, Italy': { lat: 45.4642, lng: 9.1900 },
  'Amsterdam, Netherlands': { lat: 52.3676, lng: 4.9041 },
  'Dubai, UAE': { lat: 25.2048, lng: 55.2708 },
  'Singapore, Singapore': { lat: 1.3521, lng: 103.8198 },
  'Bangkok, Thailand': { lat: 13.7563, lng: 100.5018 },
  'Tokyo, Japan': { lat: 35.6762, lng: 139.6503 },
  'Sydney, Australia': { lat: -33.8688, lng: 151.2093 },
  'Melbourne, Australia': { lat: -37.8136, lng: 144.9631 },
  };

// Create custom avatar marker
const createAvatarIcon = (user, count) => {
  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase() || '?';
  const hasAvatar = user?.avatar;
  
  // Default profile icon SVG (similar to Lucide User icon)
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
  
  let html = `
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
      ${count > 1 ? `
        <div style="
          position: absolute;
          bottom: -2px;
          right: -8px;
          background: #E53935;
          color: white;
          font-size: 11px;
          font-weight: 600;
          padding: 2px 6px;
          border-radius: 10px;
          border: 2px solid white;
        ">+${count - 1}</div>
      ` : ''}
    </div>
  `;
  
  return L.divIcon({
    html,
    className: 'custom-avatar-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 40],
  });
};

export default function WorldMap({ locations, users, connections, currentUser, myCurrentLocation, selectedDate, onDateChange, onLocationUpdate }) {
  const [preciseMode, setPreciseMode] = useState(false);
  const [showPreciseDialog, setShowPreciseDialog] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [mapboxToken, setMapboxToken] = useState(null);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await base44.functions.invoke('getMapConfig');
        if (data?.token) {
          setMapboxToken(data.token);
        }
      } catch (error) {
        console.error('Failed to fetch map config:', error);
      }
    };
    fetchConfig();
  }, []);

  // Sync precise mode with current location state if available
  useEffect(() => {
    if (myCurrentLocation) {
      setPreciseMode(!!myCurrentLocation.is_precise);
    }
  }, [myCurrentLocation]);

  const handlePreciseToggle = (checked) => {
    console.log('Precise toggle clicked:', checked, 'Current location:', myCurrentLocation);
    if (!myCurrentLocation) return;

    if (checked) {
      // Open dialog to select location
      console.log('Opening precise dialog');
      setShowPreciseDialog(true);
    } else {
      // Turn off precise mode immediately
      setPreciseMode(false);
      onLocationUpdate(myCurrentLocation.id, { 
        ...myCurrentLocation, 
        is_precise: false 
      });
    }
  };

  const handlePreciseConfirm = (coordinates) => {
    if (!myCurrentLocation) return;
    
    onLocationUpdate(myCurrentLocation.id, {
      ...myCurrentLocation,
      coordinates,
      is_precise: true
    });
    setPreciseMode(true);
    setShowPreciseDialog(false);
  };

  // Calculate initial location for dialog
  const dialogInitialLocation = React.useMemo(() => {
    if (!myCurrentLocation) return null;
    
    // If we already have coords (precise or city center), use them
    // Otherwise we might need to look up city center again
    const cityKey = `${myCurrentLocation.city}, ${myCurrentLocation.country}`;
    const defaultCoords = CITY_COORDS[cityKey] || { lat: 0, lng: 0 };
    
    // If the current location already has specific coords, use those
    // Otherwise fall back to city center
    const currentCoords = myCurrentLocation.coordinates?.lat 
      ? myCurrentLocation.coordinates 
      : defaultCoords;
      
    return {
      ...myCurrentLocation,
      coordinates: currentCoords
    };
  }, [myCurrentLocation]);

  // Group locations by city for clustering
  const groupedLocations = React.useMemo(() => {
    const groups = {};
    locations.forEach(loc => {
      // Only use precise coordinates if the location is marked as precise AND the map is in precise mode
      const usePrecise = preciseMode && loc.is_precise && loc.coordinates?.lat;
      const key = usePrecise
        ? `${loc.coordinates.lat},${loc.coordinates.lng}` 
        : `${loc.city},${loc.state||''},${loc.country}`;

      const user = users.find(u => u.email === loc.created_by);
      // Skip if user not found or no location data
      if (!user) return;

      if (!groups[key]) {
        groups[key] = {
          city: loc.city,
          state: loc.state,
          state_code: loc.state_code,
          country: loc.country,
          coordinates: loc.coordinates || { lat: 0, lng: 0 },
          users: [],
        };
      }

      if (!groups[key].users.find(u => u.email === user.email)) {
        groups[key].users.push(user);
      }
    });
    return Object.values(groups);
  }, [locations, users, preciseMode]);

  return (
    <div className="flex flex-col gap-4">
      {/* Search & Controls - Above Map */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 bg-white rounded-full border border-gray-200 px-4 py-2 z-[500] w-full md:w-auto">
          <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <LocationSearchInput 
            onSelect={(loc) => setMapCenter({ lat: loc.lat, lng: loc.lng })}
            className="border-0 shadow-none focus-visible:ring-0 w-full md:w-48 h-auto p-0 bg-transparent placeholder:text-gray-400"
          />
        </div>
        
        <div className="flex items-center justify-between md:justify-end gap-4 bg-white rounded-full border border-gray-200 px-4 py-2 overflow-x-auto">

          
          <Popover>
            <PopoverTrigger asChild>
              <button className="p-2 hover:bg-gray-100 rounded-full flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-gray-500" />
                {selectedDate && (
                  <span className="text-xs text-gray-600 font-medium">
                    {format(selectedDate, 'MMM d')}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-[9999]" align="end">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(date) => date && onDateChange(date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          <div className="flex items-center gap-2">
            <Label className="text-sm text-gray-600">Precise:</Label>
            <Switch 
              checked={preciseMode} 
              onCheckedChange={handlePreciseToggle}
              disabled={!myCurrentLocation}
            />
          </div>
        </div>
      </div>
      
      {/* Precise Location Dialog */}
      <PreciseLocationDialog
        isOpen={showPreciseDialog}
        onClose={() => setShowPreciseDialog(false)}
        onConfirm={handlePreciseConfirm}
        initialLocation={dialogInitialLocation}
        user={currentUser ? { ...currentUser, name: currentUser.full_name || currentUser.email } : null}
        mapboxToken={mapboxToken}
      />

      {/* Map */}
      <div className="h-[calc(100vh-280px)] min-h-[500px] relative rounded-xl overflow-hidden border border-gray-200">
      <MapContainer
        center={[30, 20]}
        zoom={2}
        style={{ height: '100%', width: '100%' }}
        zoomControl={true}
      >
        {mapboxToken && (
          <TileLayer
            url={`https://api.mapbox.com/styles/v1/mapbox/streets-v11/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`}
            attribution='Map data &copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors, <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC-BY-SA</a>, Imagery &copy; <a href="https://www.mapbox.com/">Mapbox</a>'
          />
        )}
        <MapController center={mapCenter} />
        
        {/* Current user marker */}
        {myCurrentLocation && currentUser && (() => {
          const cityKey = `${myCurrentLocation.city}, ${myCurrentLocation.country}`;
          const coords = myCurrentLocation.coordinates?.lat 
            ? myCurrentLocation.coordinates 
            : CITY_COORDS[cityKey];
          
          // If no coords found, try to find a partial match
          let finalCoords = coords;
          if (!finalCoords?.lat) {
            const matchingKey = Object.keys(CITY_COORDS).find(k => 
              k.toLowerCase().includes(myCurrentLocation.city?.toLowerCase()) ||
              myCurrentLocation.city?.toLowerCase().includes(k.split(',')[0].toLowerCase())
            );
            if (matchingKey) finalCoords = CITY_COORDS[matchingKey];
          }
          
          if (!finalCoords?.lat) return null;
          
          return (
            <Marker
              position={[finalCoords.lat, finalCoords.lng]}
              icon={createAvatarIcon({
                name: currentUser.full_name || currentUser.email,
                avatar: currentUser.avatar
              }, 1)}
              zIndexOffset={1000}
            >
              <Popup>
                <div className="p-2">
                  <div className="font-semibold">You are here</div>
                  <div className="text-sm text-gray-500">
                    {myCurrentLocation.city}, {myCurrentLocation.state_code ? `${myCurrentLocation.state_code}, ` : (myCurrentLocation.state ? `${myCurrentLocation.state}, ` : '')}{myCurrentLocation.country}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })()}

        {groupedLocations.map((group, idx) => {
          const coords = group.coordinates?.lat 
            ? group.coordinates 
            : CITY_COORDS[`${group.city}, ${group.country}`] || { lat: 0, lng: 0 };
          
          if (!coords.lat && !coords.lng) return null;
          
          return (
            <Marker
              key={idx}
              position={[coords.lat, coords.lng]}
              icon={createAvatarIcon(group.users[0], group.users.length)}
            >
              <Popup>
                <div className="p-2">
                  <div className="font-semibold">
                    {group.city}, {group.state_code ? `${group.state_code}, ` : (group.state ? `${group.state}, ` : '')}{group.country}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">
                    {group.users.length} {group.users.length === 1 ? 'person' : 'people'}
                  </div>
                  <div className="flex -space-x-2 mt-2">
                    {group.users.slice(0, 5).map((user, i) => (
                      <Avatar key={i} className="w-8 h-8 border-2 border-white">
                        <AvatarImage src={user.avatar} />
                        <AvatarFallback className="text-xs bg-gray-100">
                          {user.name?.charAt(0) || '?'}
                        </AvatarFallback>
                      </Avatar>
                    ))}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
      </div>
    </div>
  );
}