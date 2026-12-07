import { waldo } from '@/api/waldoClient';

// The People list (Connections tab). Shared by the page and by Layout, which
// fetches it in the background after sign-in so the tab opens with data.
// The edge function checks the session itself, so this needs no user first.
export const connectionsWithStatusQuery = {
  queryKey: ['connectionsWithStatus'],
  queryFn: async () => {
    const response = await waldo.functions.invoke('getConnectionsWithStatus');
    return response.data.connections || [];
  },
  staleTime: 60_000,
};
