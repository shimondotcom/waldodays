import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Loader2, RefreshCw, Clock } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { differenceInDays } from 'date-fns';

function daysUntilExpiry(expiresAt) {
  if (!expiresAt) return null;
  return differenceInDays(new Date(expiresAt), new Date());
}

export default function FriendsMap() {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const [mapboxToken, setMapboxToken] = useState(null);
  const [mapReady, setMapReady] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: locations = [], isLoading, refetch } = useQuery({
    queryKey: ['friendsLocations'],
    queryFn: async () => {
      const res = await base44.functions.invoke('getFriendsLocations');
      return res.data.locations || [];
    },
    enabled: !!user,
    refetchInterval: 5 * 60 * 1000,
  });

  // Fetch Mapbox token
  useEffect(() => {
    base44.functions.invoke('getMapConfig').then(res => {
      if (res.data?.token) setMapboxToken(res.data.token);
    });
  }, []);

  // Initialize Mapbox map
  useEffect(() => {
    if (!mapboxToken || !mapContainerRef.current || mapRef.current) return;

    const script = document.createElement('script');
    script.src = 'https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js';
    script.onload = () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css';
      document.head.appendChild(link);

      window.mapboxgl.accessToken = mapboxToken;
      const map = new window.mapboxgl.Map({
        container: mapContainerRef.current,
        style: 'mapbox://styles/mapbox/light-v11',
        center: [0, 20],
        zoom: 1.5,
      });
      map.addControl(new window.mapboxgl.NavigationControl(), 'top-right');
      map.on('load', () => {
        mapRef.current = map;
        setMapReady(true);
      });
    };
    document.head.appendChild(script);
  }, [mapboxToken]);

  // Add/update markers when locations change
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;

    // Remove old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const mappable = locations.filter(l => l.lat && l.lng);
    mappable.forEach((loc) => {
      const initials = (loc.friend_name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
      const daysLeft = daysUntilExpiry(loc.expires_at);
      const expiryText = daysLeft !== null
        ? (daysLeft > 0 ? `Expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}` : 'Expires today')
        : '';

      const el = document.createElement('div');
      el.style.cssText = 'width:36px;height:36px;border-radius:50%;background:#E53935;color:white;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);cursor:pointer;';
      el.textContent = initials;

      const popup = new window.mapboxgl.Popup({ offset: 20, closeButton: false }).setHTML(`
        <div style="font-family:sans-serif;padding:2px 4px;">
          <p style="font-weight:600;color:#111;margin:0 0 2px 0;">${loc.friend_name || loc.friend_email}</p>
          <p style="color:#555;margin:0 0 2px 0;font-size:13px;">${loc.city}${loc.country ? `, ${loc.country}` : ''}</p>
          ${expiryText ? `<p style="color:#999;font-size:12px;margin:0;">${expiryText}</p>` : ''}
        </div>
      `);

      const marker = new window.mapboxgl.Marker(el)
        .setLngLat([loc.lng, loc.lat])
        .setPopup(popup)
        .addTo(mapRef.current);

      markersRef.current.push(marker);
    });

    // Fit bounds to markers
    if (mappable.length > 0) {
      if (mappable.length === 1) {
        mapRef.current.flyTo({ center: [mappable[0].lng, mappable[0].lat], zoom: 5, duration: 1000 });
      } else {
        const bounds = mappable.reduce((b, loc) => b.extend([loc.lng, loc.lat]),
          new window.mapboxgl.LngLatBounds([mappable[0].lng, mappable[0].lat], [mappable[0].lng, mappable[0].lat])
        );
        mapRef.current.fitBounds(bounds, { padding: 80, duration: 1000 });
      }
    }
  }, [mapReady, locations]);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 mt-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Map</h1>
          <p className="text-sm text-gray-500 mt-0.5">See where your friends are right now</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      {/* Map — always shown */}
      <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-sm mb-6 relative" style={{ height: '440px' }}>
        <div ref={mapContainerRef} style={{ height: '100%', width: '100%' }} />
        {!mapboxToken && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
            <Loader2 className="w-8 h-8 text-gray-300 animate-spin" />
          </div>
        )}
        {mapboxToken && locations.length === 0 && mapReady && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm rounded-xl px-5 py-3 shadow-md text-sm text-gray-500 text-center pointer-events-none">
            No friend locations yet — request locations from the <strong>Connections</strong> tab
          </div>
        )}
      </div>

      {/* Friend list */}
      {isLoading ? (
        <div className="flex items-center justify-center h-24">
          <Loader2 className="w-6 h-6 text-[#E53935] animate-spin" />
        </div>
      ) : locations.length > 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
          {locations.map((loc) => {
            const daysLeft = daysUntilExpiry(loc.expires_at);
            const isExpiringSoon = daysLeft !== null && daysLeft <= 2;
            return (
              <div key={loc.id} className="flex items-center justify-between px-6 py-4">
                <div className="flex items-center gap-4">
                  <Avatar className="w-10 h-10">
                    <AvatarFallback className="bg-[#E53935] text-white font-semibold text-sm">
                      {(loc.friend_name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium text-gray-900 text-sm">{loc.friend_name || loc.friend_email}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" />
                      {loc.city}{loc.state ? `, ${loc.state}` : ''}{loc.country ? `, ${loc.country}` : ''}
                      {!loc.lat && <span className="text-gray-300 ml-1">(city only)</span>}
                    </div>
                  </div>
                </div>
                {daysLeft !== null && (
                  <Badge variant="outline" className={`text-xs gap-1 ${isExpiringSoon ? 'border-amber-300 text-amber-600' : 'text-gray-400'}`}>
                    <Clock className="w-3 h-3" />
                    {daysLeft > 0 ? `${daysLeft}d left` : 'Expires today'}
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-center text-sm text-gray-400 py-4">
          Request locations from friends on the <strong>Connections</strong> tab to see them here.
        </p>
      )}
    </div>
  );
}