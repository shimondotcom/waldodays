import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import WorldMap from '../components/map/WorldMap';
import { format } from 'date-fns';

export default function Map() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const queryClient = useQueryClient();

  // Get current user
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  // Get current user's latest locations to check for active one
  const { data: myLocations = [] } = useQuery({
    queryKey: ['myCurrentLocation'],
    queryFn: async () => {
      const user = await base44.auth.me();
      // Fetch recent locations to find the active one
      // Fetching more items to ensure we catch the current trip even if many future trips exist
      return base44.entities.LocationEvent.filter(
        { created_by: user.email },
        '-start_date',
        50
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

  // Filter locations to only show connections' locations active on selected date
  const locations = React.useMemo(() => {
    const connectionEmails = connections.map(c => c.connected_user_email);
    const targetDate = format(selectedDate, 'yyyy-MM-dd');

    return allLocations.filter(loc => {
      if (!connectionEmails.includes(loc.created_by)) return false;
      
      // Check if location is active on selected date
      return loc.start_date <= targetDate && (!loc.end_date || loc.end_date >= targetDate);
    });
  }, [allLocations, connections, selectedDate]);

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

  // Find the location that is currently active (selected date is between start and end date)
  const myCurrentLocation = React.useMemo(() => {
    if (!myLocations.length) return null;
    const targetDate = format(selectedDate, 'yyyy-MM-dd');
    
    return myLocations.find(loc => {
      // If no end_date, assume it's still active if started before or on target date
      return loc.start_date <= targetDate && (!loc.end_date || loc.end_date >= targetDate);
    });
  }, [myLocations, selectedDate]);

  const updateLocationMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.LocationEvent.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myCurrentLocation'] });
    },
  });

  const handleLocationUpdate = (id, data) => {
    updateLocationMutation.mutate({ id, data });
  };

  return (
    <div className="h-full">
      <WorldMap 
        locations={locations} 
        users={users}
        connections={connections}
        currentUser={currentUser}
        myCurrentLocation={myCurrentLocation}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onLocationUpdate={handleLocationUpdate}
      />
    </div>
  );
}