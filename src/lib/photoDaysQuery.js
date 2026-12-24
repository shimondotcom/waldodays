import { supabase } from '@/api/waldoClient';

const PAGE = 1000;

// Days a photo backs up, saved by the iPhone app's photo check: [{ date, region }].
// The record is still right without them, so a failure isn't shown.
export const photoDaysQuery = {
  queryKey: ['photoDays'],
  queryFn: async () => {
    const all = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase.from('photo_days').select('date, region').order('date').order('region').range(from, from + PAGE - 1);
      if (error) throw error;
      all.push(...data);
      if (data.length < PAGE) return all;
    }
  },
};
