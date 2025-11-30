import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Search, Clock, Filter, Navigation } from 'lucide-react';
import LocationSearchInput from "@/components/location/LocationSearchInput";
import { base44 } from '@/api/base44Client';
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

export default function WorldMap({ locations, users, connections, currentUser, myCurrentLocation }) {
  const [preciseMode, setPreciseMode] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [mapboxToken, setMapboxToken] = useState(null);
  const [userLocation, setUserLocation] = useState(null);

  const handleLocateMe = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ lat: latitude, lng: longitude });
          setMapCenter({ lat: latitude, lng: longitude });
        },
        (error) => {
          console.error("Error getting location:", error);
          alert("Could not get your location. Please check your browser settings.");
        }
      );
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  };

  // Custom pulsing blue dot icon for user's current GPS location
  const userLocationIcon = L.divIcon({
    className: 'user-location-marker',
    html: `
      <div class="relative flex items-center justify-center w-6 h-6">
        <span class="absolute inline-flex w-full h-full rounded-full opacity-75 bg-blue-400 animate-ping"></span>
        <span class="relative inline-flex w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-lg"></span>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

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

  // Group locations by city for clustering
  const groupedLocations = React.useMemo(() => {
    const groups = {};
    locations.forEach(loc => {
      const key = preciseMode 
        ? `${loc.coordinates?.lat},${loc.coordinates?.lng}` 
        : `${loc.city},${loc.country}`;
      if (!groups[key]) {
        groups[key] = {
          city: loc.city,
          country: loc.country,
          coordinates: loc.coordinates || { lat: 0, lng: 0 },
          users: [],
        };
      }
      const user = users.find(u => u.email === loc.created_by);
      if (user && !groups[key].users.find(u => u.email === user.email)) {
        groups[key].users.push(user);
      }
    });
    return Object.values(groups);
  }, [locations, users, preciseMode]);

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
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Search & Controls - Above Map */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 bg-white rounded-full border border-gray-200 px-4 py-2 z-[500]">
          <Search className="w-4 h-4 text-gray-400" />
          <LocationSearchInput 
            onSelect={(loc) => setMapCenter({ lat: loc.lat, lng: loc.lng })}
            className="border-0 shadow-none focus-visible:ring-0 w-48 h-auto p-0 bg-transparent placeholder:text-gray-400"
          />
        </div>
        
        <div className="flex items-center gap-4 bg-white rounded-full border border-gray-200 px-4 py-2">
          <button 
            onClick={handleLocateMe}
            className="p-2 hover:bg-gray-100 rounded-full"
            title="Show my current location"
          >
            <Navigation className="w-4 h-4 text-gray-500" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full">
            <Filter className="w-4 h-4 text-gray-500" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full">
            <Clock className="w-4 h-4 text-gray-500" />
          </button>
          <div className="flex items-center gap-2">
            <Label className="text-sm text-gray-600">Precise:</Label>
            <Switch 
              checked={preciseMode} 
              onCheckedChange={setPreciseMode}
            />
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="h-[calc(100vh-280px)] min-h-[500px] relative rounded-xl overflow-hidden border border-gray-200">
      <MapContainer
        center={[30, 20]}
        zoom={2}
        style={{ height: '100%', width: '100%' }}
        zoomControl={true}
      >
        <TileLayer
          url={mapboxToken 
            ? `https://api.mapbox.com/styles/v1/mapbox/streets-v11/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`
            : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          }
          attribution={mapboxToken
            ? 'Map data &copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors, <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC-BY-SA</a>, Imagery &copy; <a href="https://www.mapbox.com/">Mapbox</a>'
            : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          }
        />
        <MapController center={mapCenter} />

        {/* User GPS Location Marker */}
        {userLocation && (
          <Marker
            position={[userLocation.lat, userLocation.lng]}
            icon={userLocationIcon}
            zIndexOffset={2000}
          >
            <Popup>
              <div className="text-sm font-medium">You are here (GPS)</div>
            </Popup>
          </Marker>
        )}
        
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
                  <div className="text-sm text-gray-500">{myCurrentLocation.city}, {myCurrentLocation.country}</div>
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
                  <div className="font-semibold">{group.city}, {group.country}</div>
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