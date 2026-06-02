import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Loader2, RefreshCw, Clock, Send } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';
import RequestLocationDialog from '@/components/connections/RequestLocationDialog';

// Fix leaflet default icon issue in bundled apps
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

function createFriendIcon(initials) {
  return L.divIcon({
    html: `<div style="width:36px;height:36px;border-radius:50%;background:#E53935;color:white;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);">${initials}</div>`,
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -20],
  });
}

function daysUntilExpiry(expiresAt) {
  if (!expiresAt) return null;
  return differenceInDays(new Date(expiresAt), new Date());
}

export default function FriendsMap() {
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: locationsData, isLoading, refetch } = useQuery({
    queryKey: ['friendsLocations'],
    queryFn: async () => {
      const res = await base44.functions.invoke('getFriendsLocations');
      return res.data.locations || [];
    },
    enabled: !!user,
    refetchInterval: 5 * 60 * 1000,
  });

  const { data: connections = [] } = useQuery({
    queryKey: ['connectionsWithStatus'],
    queryFn: async () => {
      const res = await base44.functions.invoke('getConnectionsWithStatus');
      return res.data.connections || [];
    },
    enabled: !!user,
  });

  const locations = locationsData || [];
  const mappableLocations = locations.filter(l => l.lat && l.lng);
  const nonMappable = locations.filter(l => !l.lat || !l.lng);

  const mapCenter = mappableLocations.length > 0
    ? [mappableLocations[0].lat, mappableLocations[0].lng]
    : [20, 0];

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 mt-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Friends Map</h1>
          <p className="text-sm text-gray-500 mt-0.5">See where your friends are right now</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Button
            size="sm"
            className="gap-2 bg-[#E53935] hover:bg-[#D32F2F]"
            onClick={() => setShowRequestDialog(true)}
          >
            <Send className="w-4 h-4" />
            Request Location
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 text-[#E53935] animate-spin" />
        </div>
      ) : locations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <MapPin className="w-8 h-8 text-[#E53935]" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No friend locations yet</h3>
          <p className="text-gray-500 text-sm mb-6 max-w-sm mx-auto">
            Request your friends' locations and they'll appear here once they respond.
          </p>
          <Button
            className="bg-[#E53935] hover:bg-[#D32F2F] gap-2"
            onClick={() => setShowRequestDialog(true)}
          >
            <Send className="w-4 h-4" />
            Request a Location
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Map */}
          {mappableLocations.length > 0 && (
            <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-sm" style={{ height: '420px' }}>
              <MapContainer center={mapCenter} zoom={3} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {mappableLocations.map((loc) => {
                  const initials = (loc.friend_name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                  const daysLeft = daysUntilExpiry(loc.expires_at);
                  return (
                    <Marker
                      key={loc.id}
                      position={[loc.lat, loc.lng]}
                      icon={createFriendIcon(initials)}
                    >
                      <Popup>
                        <div className="text-sm">
                          <p className="font-semibold text-gray-900">{loc.friend_name || loc.friend_email}</p>
                          <p className="text-gray-600">{loc.city}{loc.country ? `, ${loc.country}` : ''}</p>
                          {daysLeft !== null && (
                            <p className="text-gray-400 text-xs mt-1">
                              {daysLeft > 0 ? `Expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}` : 'Expires today'}
                            </p>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>
          )}

          {/* Friend list */}
          <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
            {locations.map((loc) => {
              const daysLeft = daysUntilExpiry(loc.expires_at);
              const isExpiringSoon = daysLeft !== null && daysLeft <= 2;
              return (
                <div key={loc.id} className="flex items-center justify-between px-6 py-4">
                  <div className="flex items-center gap-4">
                    <Avatar className="w-11 h-11">
                      <AvatarFallback className="bg-[#E53935] text-white font-semibold">
                        {(loc.friend_name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium text-gray-900">{loc.friend_name || loc.friend_email}</div>
                      <div className="text-sm text-gray-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {loc.city}{loc.state ? `, ${loc.state}` : ''}{loc.country ? `, ${loc.country}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {daysLeft !== null && (
                      <Badge variant="outline" className={`text-xs gap-1 ${isExpiringSoon ? 'border-amber-300 text-amber-600' : 'text-gray-500'}`}>
                        <Clock className="w-3 h-3" />
                        {daysLeft > 0 ? `${daysLeft}d left` : 'Expires today'}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* City-only (no coords) */}
          {nonMappable.length > 0 && mappableLocations.length > 0 && (
            <p className="text-xs text-gray-400 text-center">
              {nonMappable.length} friend{nonMappable.length > 1 ? 's' : ''} shared city-only (no map pin available)
            </p>
          )}
        </div>
      )}

      <RequestLocationDialog
        open={showRequestDialog}
        onOpenChange={setShowRequestDialog}
        connections={connections}
        onSuccess={() => {
          toast.success('Location request sent!');
          queryClient.invalidateQueries({ queryKey: ['friendsLocations'] });
        }}
      />
    </div>
  );
}