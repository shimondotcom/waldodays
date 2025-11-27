import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import WorldMap from '../components/map/WorldMap';

export default function Map() {
  // Get current user
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  // Get current user's latest location
  const { data: myLocations = [] } = useQuery({
    queryKey: ['myCurrentLocation'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.LocationEvent.filter(
        { created_by: user.email },
        '-start_date',
        1
      );
    },
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['allLocations'],
    queryFn: () => base44.entities.LocationEvent.filter(
      { visibility: 'public' },
      '-start_date',
      100
    ),
  });

  const { data: connections = [] } = useQuery({
    queryKey: ['myConnections'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Connection.filter(
        { user_id: user.id, status: 'accepted' }
      );
    },
  });

  // Get unique users from locations
  const users = React.useMemo(() => {
    const userMap = {};
    locations.forEach(loc => {
      if (!userMap[loc.created_by]) {
        userMap[loc.created_by] = {
          email: loc.created_by,
          name: loc.created_by.split('@')[0],
        };
      }
    });
    // Add current user with their avatar
    if (currentUser) {
      userMap[currentUser.email] = {
        email: currentUser.email,
        name: currentUser.full_name || currentUser.email.split('@')[0],
        avatar: currentUser.avatar,
      };
    }
    return Object.values(userMap);
  }, [locations, currentUser]);

  const myCurrentLocation = myLocations[0];

  return (
    <div className="h-full">
      <WorldMap 
        locations={locations} 
        users={users}
        connections={connections}
        currentUser={currentUser}
        myCurrentLocation={myCurrentLocation}
      />
    </div>
  );
}