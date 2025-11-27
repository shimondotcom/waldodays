import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import WorldMap from '../components/map/WorldMap';

export default function Map() {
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
    return Object.values(userMap);
  }, [locations]);

  return (
    <div className="h-full">
      <WorldMap 
        locations={locations} 
        users={users}
        connections={connections}
      />
    </div>
  );
}