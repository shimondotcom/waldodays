import { supabase, waldo } from '@/api/waldoClient';

// Shared React Query options for the Updates tab, also used by the Location
// page (delivery summaries). Layout loads both in
// the background after sign-in, so the tab opens with data.

export const FEED_PAGE_SIZE = 20;

// Updates from you and your people, newest first (waldo_feed).
export const feedQuery = (userId) => ({
  queryKey: ['feed', userId],
  queryFn: async ({ pageParam }) => {
    const { data, error } = await supabase.rpc('waldo_feed', { p_before: pageParam, p_limit: FEED_PAGE_SIZE });
    if (error) throw error;
    return data || [];
  },
  initialPageParam: null,
  getNextPageParam: (last) => (last.length === FEED_PAGE_SIZE ? last[last.length - 1].created_date : undefined),
});

// Who got each of your trips and photo updates (badges on your posts).
export const deliverySummariesQuery = {
  queryKey: ['deliverySummaries'],
  queryFn: async () => (await waldo.functions.invoke('getDeliveryReport', {})).data,
  staleTime: 15_000,
};

// After sign-in: the first page of the feed, then delivery summaries if the
// feed has any of your own posts (the only ones that show them).
export async function prefetchUpdates(queryClient, userId) {
  await queryClient.prefetchInfiniteQuery(feedQuery(userId));
  const feed = queryClient.getQueryData(feedQuery(userId).queryKey);
  if (feed?.pages?.[0]?.some((p) => p.is_mine)) {
    await queryClient.prefetchQuery(deliverySummariesQuery);
  }
}
