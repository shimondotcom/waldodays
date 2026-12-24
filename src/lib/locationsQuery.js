import { waldo } from '@/api/waldoClient';

// Your trips, newest first. Shared by the Dashboard and Location pages so
// they read one cached list.
export const myLocationsQuery = {
  queryKey: ['myLocations'],
  queryFn: async () => {
    const user = await waldo.auth.me();
    return waldo.entities.LocationEvent.filter({ created_by: user.email }, '-start_date');
  },
};
