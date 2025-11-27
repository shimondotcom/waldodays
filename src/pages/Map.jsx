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

  const { data: connections = [] } = useQuery({
    queryKey: ['myConnections'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Connection.filter(
        { user_id: user.id, status: 'accepted' }
      );
    },
  });

  // Get all locations to filter by connections
  const { data: allLocations = [] } = useQuery({
    queryKey: ['allLocations'],
    queryFn: () => base44.entities.LocationEvent.list('-start_date', 200),
  });

  // Filter locations to only show connections' locations
  const locations = React.useMemo(() => {
    const connectionEmails = connections.map(c => c.connected_user_email);
    return allLocations.filter(loc => connectionEmails.includes(loc.created_by));
  }, [allLocations, connections]);

  // Get unique users from filtered locations
  const users = React.useMemo(() => {
    const userMap = {};
    locations.forEach(loc => {
      const connection = connections.find(c => c.connected_user_email === loc.created_by);
      if (!userMap[loc.created_by]) {
        userMap[loc.created_by] = {
          email: loc.created_by,
          name: connection?.connected_user_name || loc.created_by.split('@')[0],
          avatar: connection?.connected_user_avatar,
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
  }, [locations, connections, currentUser]);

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