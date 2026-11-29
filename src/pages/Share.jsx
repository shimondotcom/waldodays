import React, { useState, useEffect } from 'react';
import { waldo } from '@/api/waldoClient';
import { useQuery } from '@tanstack/react-query';
import ShareProfileSection from '../components/location/ShareProfileSection';
import { createPageUrl } from '../utils';

export default function Share() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const load = async () => {
      const isAuth = await waldo.auth.isAuthenticated();
      if (!isAuth) { window.location.replace(createPageUrl('Home')); return; }
      const userData = await waldo.auth.me();
      setUser(userData);
    };
    load();
  }, []);

  const { data: locations = [] } = useQuery({
    queryKey: ['myLocations'],
    queryFn: async () => {
      const u = await waldo.auth.me();
      return waldo.entities.LocationEvent.filter({ created_by: u.email }, '-start_date');
    },
    enabled: !!user,
  });

  if (!user) return null;

  return (
    <div className="max-w-2xl mx-auto">
      <ShareProfileSection user={user} locations={locations} />
    </div>
  );
}