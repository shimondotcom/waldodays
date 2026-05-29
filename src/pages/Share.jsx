import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import ShareProfileSection from '../components/location/ShareProfileSection';
import { createPageUrl } from '../utils';

export default function Share() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const load = async () => {
      const isAuth = await base44.auth.isAuthenticated();
      if (!isAuth) { window.location.replace(createPageUrl('Home')); return; }
      const userData = await base44.auth.me();
      setUser(userData);
    };
    load();
  }, []);

  const { data: locations = [] } = useQuery({
    queryKey: ['myLocations'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.LocationEvent.filter({ created_by: u.email }, '-start_date');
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