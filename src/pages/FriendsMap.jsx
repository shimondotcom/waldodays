import React, { useState, useEffect, useRef } from 'react';
import { waldo } from '@/api/waldoClient';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/lib/ThemeProvider';
import { MapPin, Loader2, Clock, Users } from 'lucide-react';
import { differenceInDays } from 'date-fns';
import { Link } from 'react-router-dom';
import { groupsApi } from '@/lib/groups';
import GroupIcon, { GroupChip } from '@/components/groups/GroupIcon';
import { cn } from '@/lib/utils';

// Ring colours on the map: people you're connected with, and people you
// share a group with (who chose to show their city to the group).
const RING = { connection: '#16A34A', group: '#06B6D4', you: '#10B981' };

function daysUntilExpiry(expiresAt) {
  if (!expiresAt) return null;
  return differenceInDays(new Date(expiresAt), new Date());
}

// Returns 1.0 when fresh, fades to 0.25 as it approaches expiry
function getFadeOpacity(daysLeft, durationDays) {
  if (daysLeft === null || !durationDays) return 1;
  if (daysLeft <= 0) return 0.25;
  const fraction = daysLeft / durationDays;
  if (fraction > 0.5) return 1;
  // Fade from 1.0 → 0.25 over the last 50% of the duration
  return 0.25 + (fraction / 0.5) * 0.75;
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

// Assign a consistent color per person based on their name
const AVATAR_COLORS = [
  '#E0243A', '#8E24AA', '#1E88E5', '#00897B',
  '#F4511E', '#6D4C41', '#3949AB', '#039BE5',
];
function avatarColor(name) {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const mapStyle = (dark) => `mapbox://styles/mapbox/${dark ? 'dark-v11' : 'light-v11'}`;
const mapFog = (dark) => dark
  ? { color: 'rgb(13,17,23)', 'high-color': 'rgb(30,40,60)', 'horizon-blend': 0.04, 'space-color': 'rgb(5,7,12)' }
  : { color: 'rgb(240,245,255)', 'high-color': 'rgb(200,215,255)', 'horizon-blend': 0.04 };

export default function FriendsMap() {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const [mapboxToken, setMapboxToken] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [filter, setFilter] = useState('all'); // all / connections / groups / group:<id>
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);

  // Follow light/dark mode. Markers are DOM elements, so they survive setStyle.
  useEffect(() => {
    if (isDarkRef.current === isDark) return;
    isDarkRef.current = isDark;
    mapRef.current?.setStyle(mapStyle(isDark));
  }, [isDark]);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => waldo.auth.me(),
  });

  const { data: locations, isLoading } = useQuery({
    queryKey: ['friendsLocations'],
    queryFn: async () => {
      const res = await waldo.functions.invoke('getFriendsLocations');
      return res.data.locations || [];
    },
    enabled: !!user,
    refetchInterval: 5 * 60 * 1000,
  });

  const { data: groupLocations = [] } = useQuery({
    queryKey: ['groupLocations'],
    queryFn: groupsApi.locations,
    enabled: !!user,
    refetchInterval: 5 * 60 * 1000,
  });

  const { data: myGroups = [] } = useQuery({
    queryKey: ['myGroups', user?.id],
    queryFn: groupsApi.mine,
    enabled: !!user,
  });
  const activeGroups = myGroups.filter((g) => g.my_status === 'active');

  // Connections first; group members who aren't also connections are added
  // as "group" people. Everyone carries the groups you share with them.
  const people = React.useMemo(() => {
    const groupsByUser = new Map(groupLocations.map((g) => [g.user_id, g.groups || []]));
    const connections = (locations || []).map((l) => ({
      ...l,
      relation: 'connection',
      groups: (l.user_id && groupsByUser.get(l.user_id)) || [],
    }));
    const connected = new Set(connections.map((l) => l.user_id).filter(Boolean));
    const fromGroups = groupLocations
      .filter((g) => !connected.has(g.user_id))
      .map((g) => ({
        id: `group_${g.user_id}`,
        user_id: g.user_id,
        relation: 'group',
        friend_name: g.name,
        avatar: g.avatar,
        city: g.city,
        state: g.state,
        country: g.country,
        lat: g.lat,
        lng: g.lng,
        is_home_base: g.is_home,
        groups: g.groups || [],
      }));
    return [...connections, ...fromGroups];
  }, [locations, groupLocations]);

  const shown = React.useMemo(() => people.filter((p) => {
    if (filter === 'all') return true;
    if (filter === 'connections') return p.relation === 'connection';
    if (filter === 'groups') return p.groups.length > 0;
    const id = filter.slice(6);
    return p.groups.some((g) => g.id === id);
  }), [people, filter]);

  // Get user's own location
  const { data: userLocations } = useQuery({
    queryKey: ['userLocations', user?.id],
    queryFn: async () => {
      const res = await waldo.entities.LocationEvent.filter({ 
        created_by_id: user.id 
      }, '-start_date', 1);
      return res.length > 0 ? res[0] : null;
    },
    enabled: !!user,
    refetchInterval: 5 * 60 * 1000,
  });

  useEffect(() => {
    waldo.functions.invoke('getMapConfig').then(res => {
      if (res.data?.token) setMapboxToken(res.data.token);
    });
  }, []);

  // Initialize Mapbox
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
        style: mapStyle(isDarkRef.current),
        center: [10, 25],
        zoom: 1.6,
        projection: 'globe',
      });
      map.addControl(new window.mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      // style.load fires on first load and again after a theme switch.
      map.on('style.load', () => map.setFog(mapFog(isDarkRef.current)));
      map.on('load', () => {
        mapRef.current = map;
        setMapReady(true);
      });
    };
    document.head.appendChild(script);
  }, [mapboxToken]);

  const allLocationsRef = useRef([]);
  const zoomClusterRef = useRef(null);

  // Build the full locations array whenever data changes
  useEffect(() => {
    const all = [];
    if (userLocations && userLocations.coordinates?.lat && userLocations.coordinates?.lng) {
      all.push({
        lat: userLocations.coordinates.lat,
        lng: userLocations.coordinates.lng,
        friend_name: 'You',
        city: userLocations.city,
        state: userLocations.state,
        country: userLocations.country,
        is_user: true,
        _isUserLocation: true,
        id: 'user-self',
      });
    }
    const mappable = shown.filter(l => l.lat && l.lng);
    all.push(...mappable);
    allLocationsRef.current = all;
  }, [shown, userLocations]);

  // Cluster locations based on current zoom level
  const clusterLocations = (allLocs, zoom) => {
    // Degrees per pixel at a given zoom (approx). At zoom 0 ~= 360deg per 256px.
    // We want to cluster points within ~40px of each other.
    const degreesPerPixel = 360 / (256 * Math.pow(2, zoom));
    const threshold = degreesPerPixel * 40; // ~40px cluster radius

    const used = new Array(allLocs.length).fill(false);
    const groups = [];

    for (let i = 0; i < allLocs.length; i++) {
      if (used[i]) continue;
      const group = [allLocs[i]];
      used[i] = true;
      for (let j = i + 1; j < allLocs.length; j++) {
        if (used[j]) continue;
        const dLat = Math.abs(allLocs[i].lat - allLocs[j].lat);
        const dLng = Math.abs(allLocs[i].lng - allLocs[j].lng);
        if (dLat < threshold && dLng < threshold) {
          group.push(allLocs[j]);
          used[j] = true;
        }
      }
      // Centroid
      const lat = group.reduce((s, l) => s + l.lat, 0) / group.length;
      const lng = group.reduce((s, l) => s + l.lng, 0) / group.length;
      groups.push({ lat, lng, locs: group });
    }
    return groups;
  };

  const renderMarkers = (zoom) => {
    if (!mapRef.current) return;
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const allLocs = allLocationsRef.current;
    if (!allLocs.length) return;

    const groups = clusterLocations(allLocs, zoom);

    groups.forEach(({ lat, lng, locs }) => {
      const isCluster = locs.length > 1;

      if (isCluster) {
        const clusterWrapper = document.createElement('div');
        clusterWrapper.style.cssText = 'position:relative;width:48px;height:48px;cursor:pointer;';

        const clusterPulse = document.createElement('div');
        clusterPulse.style.cssText = `position:absolute;inset:-8px;border-radius:50%;background:#E0243A33;animation:pulse 2s ease-out infinite;`;

        const clusterAvatar = document.createElement('div');
        clusterAvatar.style.cssText = `
          width:48px;height:48px;border-radius:50%;
          background:#E0243A;color:white;
          font-weight:700;font-size:17px;
          display:flex;align-items:center;justify-content:center;
          border:3px solid white;
          box-shadow:0 4px 14px rgba(0,0,0,0.25);
          position:relative;z-index:1;
          transition:transform 0.15s ease;
        `;
        clusterAvatar.textContent = locs.length;
        clusterAvatar.addEventListener('mouseenter', () => { clusterAvatar.style.transform = 'scale(1.1)'; });
        clusterAvatar.addEventListener('mouseleave', () => { clusterAvatar.style.transform = 'scale(1)'; });

        const clusterPin = document.createElement('div');
        clusterPin.style.cssText = `width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:10px solid #E0243A;position:absolute;bottom:-10px;left:50%;transform:translateX(-50%);z-index:1;`;

        clusterWrapper.appendChild(clusterPulse);
        clusterWrapper.appendChild(clusterAvatar);
        clusterWrapper.appendChild(clusterPin);

        clusterWrapper.addEventListener('click', () => {
          const newZoom = Math.min(mapRef.current.getZoom() + 3, 14);
          mapRef.current.flyTo({ center: [lng, lat], zoom: newZoom, duration: 700 });
        });

        const m = new window.mapboxgl.Marker({ element: clusterWrapper, anchor: 'bottom', offset: [0, 4] })
          .setLngLat([lng, lat])
          .addTo(mapRef.current);
        markersRef.current.push(m);

      } else {
        const loc = locs[0];
        const isUser = loc._isUserLocation;
        const name = loc.friend_name || loc.friend_email || '?';
        const initials = getInitials(name);
        const color = avatarColor(name);
        const daysLeft = isUser ? null : daysUntilExpiry(loc.expires_at);
        const opacity = isUser ? 1 : getFadeOpacity(daysLeft, loc.duration_days);
        const isFading = !isUser && opacity < 0.7;
        const size = isUser ? 50 : 42;
        const markerBg = isUser ? '#10B981' : (isFading ? '#9ca3af' : '#E0243A');
        const ring = isUser ? '#ffffff' : RING[loc.relation] || '#ffffff';

        const wrapper = document.createElement('div');
        wrapper.style.cssText = `position:relative;width:${size}px;height:${size}px;cursor:pointer;opacity:${opacity};`;

        const pulse = document.createElement('div');
        pulse.style.cssText = `position:absolute;inset:-6px;border-radius:50%;background:${isUser ? '#10B98133' : '#E0243A22'};${!isFading ? 'animation:pulse 2s ease-out infinite;' : ''}`;

        const avatar = document.createElement('div');
        avatar.style.cssText = `
          width:${size}px;height:${size}px;border-radius:50%;
          background:${markerBg};color:white;
          font-weight:700;font-size:${isUser ? '14px' : '13px'};
          display:flex;align-items:center;justify-content:center;
          border:3px solid ${ring};
          box-shadow:0 0 0 2px white, 0 4px 14px rgba(0,0,0,0.2);
          position:relative;z-index:1;
          transition:transform 0.15s ease;
          ${isFading ? 'filter:grayscale(50%);' : ''}
        `;
        avatar.textContent = isUser ? 'You' : initials;
        avatar.addEventListener('mouseenter', () => { avatar.style.transform = 'scale(1.1)'; });
        avatar.addEventListener('mouseleave', () => { avatar.style.transform = 'scale(1)'; });

        const pin = document.createElement('div');
        const pinSize = isUser ? 6 : 5;
        pin.style.cssText = `width:0;height:0;border-left:${pinSize}px solid transparent;border-right:${pinSize}px solid transparent;border-top:${pinSize + 3}px solid ${markerBg};position:absolute;bottom:-${pinSize + 2}px;left:50%;transform:translateX(-50%);z-index:1;`;

        wrapper.appendChild(pulse);
        wrapper.appendChild(avatar);
        wrapper.appendChild(pin);
        wrapper.addEventListener('click', () => setSelectedLocation(loc));

        const m = new window.mapboxgl.Marker({ element: wrapper, anchor: 'bottom', offset: [0, 4] })
          .setLngLat([loc.lng, loc.lat])
          .addTo(mapRef.current);
        markersRef.current.push(m);
      }
    });

    if (!document.getElementById('waldo-pulse-style')) {
      const style = document.createElement('style');
      style.id = 'waldo-pulse-style';
      style.textContent = `@keyframes pulse { 0%{opacity:0.7;transform:scale(1)} 70%{opacity:0;transform:scale(1.8)} 100%{opacity:0;transform:scale(1.8)} }`;
      document.head.appendChild(style);
    }
  };

  // Place markers — re-render on zoom change
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;

    const allLocs = allLocationsRef.current;
    renderMarkers(mapRef.current.getZoom());

    // Re-cluster on zoom
    if (zoomClusterRef.current) mapRef.current.off('zoomend', zoomClusterRef.current);
    zoomClusterRef.current = () => renderMarkers(mapRef.current.getZoom());
    mapRef.current.on('zoomend', zoomClusterRef.current);

    const locationsWithCoords = allLocs.filter(l => l.lat && l.lng);
    if (locationsWithCoords.length === 1) {
      mapRef.current.flyTo({ center: [locationsWithCoords[0].lng, locationsWithCoords[0].lat], zoom: 5, duration: 1200 });
    } else if (locationsWithCoords.length > 1) {
      const bounds = locationsWithCoords.reduce(
        (b, loc) => b.extend([loc.lng, loc.lat]),
        new window.mapboxgl.LngLatBounds([locationsWithCoords[0].lng, locationsWithCoords[0].lat], [locationsWithCoords[0].lng, locationsWithCoords[0].lat])
      );
      mapRef.current.fitBounds(bounds, { padding: 100, duration: 1200, maxZoom: 8 });
    }
  }, [mapReady, shown, userLocations]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between pt-6">
        <div>
          <h1 className="font-display text-4xl leading-tight text-ink">Where's everyone?</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {isLoading
              ? 'Loading...'
              : people.length > 0
                ? `${people.length} ${people.length !== 1 ? 'people' : 'person'} sharing their city`
                : 'No locations yet'}
          </p>
        </div>

      </div>

      {/* Filter: everyone, your connections, your groups, or one group */}
      {(activeGroups.length > 0 || groupLocations.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
            {[['all', 'All'], ['connections', 'Connections'], ['groups', 'Groups']].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-sm border whitespace-nowrap transition-colors',
                  filter === value ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
                )}
              >
                {label}
              </button>
            ))}
            {activeGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setFilter(`group:${g.id}`)}
                className={cn(
                  'pl-1.5 pr-3.5 py-1 rounded-full text-sm border whitespace-nowrap transition-colors inline-flex items-center gap-1.5',
                  filter === `group:${g.id}` ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
                )}
              >
                <GroupIcon group={g} className="w-5 h-5 text-[10px]" rounded="rounded-full" />
                {g.name}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-4 text-xs text-gray-600">
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-[3px]" style={{ borderColor: RING.connection }} />Connection</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-[3px]" style={{ borderColor: RING.group }} />Shared group</span>
          </div>
        </div>
      )}

      {/* Map */}
      <div className="rounded-2xl overflow-hidden shadow-md border border-gray-100 relative" style={{ height: '460px' }}>
        <div ref={mapContainerRef} style={{ height: '100%', width: '100%' }} />

        {!mapboxToken && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
            <Loader2 className="w-8 h-8 text-gray-300 animate-spin" />
          </div>
        )}

        {mapboxToken && !isLoading && shown.length === 0 && mapReady && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-surface/90 backdrop-blur-sm rounded-2xl px-6 py-5 shadow-lg text-center max-w-xs mx-4">
              <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-gray-700">No locations yet</p>
              <p className="text-xs text-gray-400 mt-1">
                {filter === 'all' || filter === 'connections'
                  ? <>Request locations from friends on the <strong>Connections</strong> tab</>
                  : 'Nobody in this group is showing their city yet'}
              </p>
            </div>
          </div>
        )}

        {/* Selected location popup overlay */}
        {selectedLocation && (
          <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-72">
            <div className="bg-surface rounded-2xl shadow-xl border border-gray-100 p-4 relative">
              <button
                onClick={() => setSelectedLocation(null)}
                className="absolute top-3 right-3 text-gray-300 hover:text-gray-500 text-lg leading-none"
              >×</button>
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 border-[3px] shadow"
                  style={{ background: avatarColor(selectedLocation.friend_name || selectedLocation.friend_email), borderColor: RING[selectedLocation.relation] || 'white' }}
                >
                  {getInitials(selectedLocation.friend_name || selectedLocation.friend_email)}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm truncate">
                    {selectedLocation.is_user ? 'Your Location' : (selectedLocation.friend_name || selectedLocation.friend_email)}
                  </p>
                  <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 flex-shrink-0 text-brand" />
                    {selectedLocation.city}{selectedLocation.state ? `, ${selectedLocation.state}` : ''}{selectedLocation.country ? `, ${selectedLocation.country}` : ''}
                  </p>
                </div>
              </div>
              {selectedLocation.groups?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedLocation.groups.map((g) => (
                    <Link key={g.id} to={`/g/${g.slug}`} className="max-w-full hover:opacity-80"><GroupChip group={g} /></Link>
                  ))}
                </div>
              )}
              {!selectedLocation.is_user && (() => {
                const d = daysUntilExpiry(selectedLocation.expires_at);
                if (d === null) return null;
                return (
                  <div className={`mt-3 text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${d <= 2 ? 'bg-amber-50 text-amber-600' : 'bg-gray-50 text-gray-400'}`}>
                    <Clock className="w-3 h-3" />
                    {d > 0 ? `Sharing for ${d} more day${d !== 1 ? 's' : ''}` : 'Expires today'}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Friend grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-surface rounded-2xl border border-gray-100 p-4 flex items-center gap-3 animate-pulse">
              <div className="w-11 h-11 rounded-full bg-gray-100 flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 bg-gray-100 rounded w-2/3" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : shown.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {shown.map((loc) => {
            const name = loc.friend_name || loc.friend_email || '?';
            const color = avatarColor(name);
            const daysLeft = daysUntilExpiry(loc.expires_at);
            const opacity = getFadeOpacity(daysLeft, loc.duration_days);
            const isFading = opacity < 0.7;
            const isExpiringSoon = daysLeft !== null && daysLeft <= 2;
            const isSelected = selectedLocation?.id === loc.id;

            return (
              <button
                key={loc.id}
                onClick={() => {
                  setSelectedLocation(isSelected ? null : loc);
                  if (loc.lat && loc.lng && mapRef.current) {
                    mapRef.current.flyTo({ center: [loc.lng, loc.lat], zoom: 6, duration: 800 });
                  }
                }}
                style={{ opacity }}
                className={`bg-surface rounded-2xl border text-left p-4 flex items-center gap-3 transition-all hover:shadow-md ${
                  isSelected ? 'border-gray-300 shadow-md' : 'border-gray-100 hover:border-gray-200'
                }`}
              >
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 border-[3px] shadow-sm"
                  style={{ background: isFading ? '#9ca3af' : color, filter: isFading ? 'grayscale(50%)' : 'none', borderColor: RING[loc.relation] || 'white' }}
                >
                  {getInitials(name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 text-sm truncate">{name}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 flex-shrink-0 text-brand" />
                    {loc.city}{loc.state ? `, ${loc.state}` : ''}{loc.country ? `, ${loc.country}` : ''}
                  </p>
                  {loc.relation === 'group' && loc.groups.length > 0 && (
                    <p className="text-xs text-cyan-700 mt-0.5 truncate">
                      {loc.groups.map((g) => g.name).join(', ')}
                    </p>
                  )}
                </div>
                {daysLeft !== null && (
                  <div className={`text-xs flex items-center gap-1 whitespace-nowrap px-2 py-1 rounded-lg flex-shrink-0 ${
                    isExpiringSoon ? 'bg-amber-50 text-amber-600' : 'bg-gray-50 text-gray-400'
                  }`}>
                    <Clock className="w-3 h-3" />
                    {daysLeft > 0 ? `${daysLeft}d` : 'today'}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}