import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Images } from 'lucide-react';
import { supabase } from '@/api/waldoClient';

// Shown on the Location page until someone sends their first photo update,
// so the feature is the first thing a new account sees.
export default function ShareYourWeekCard({ userId }) {
  const { data: hasPosted, isLoading } = useQuery({
    queryKey: ['hasPosted', userId],
    queryFn: async () => {
      const { count, error } = await supabase.from('posts').select('id', { count: 'exact', head: true }).eq('created_by_id', userId).is('deleted_at', null);
      if (error) throw error;
      return count > 0;
    },
    enabled: !!userId,
    staleTime: 60_000,
  });

  if (!userId || isLoading || hasPosted !== false) return null;

  return (
    <Link
      to="/Updates?compose=1"
      className="group flex items-center gap-4 rounded-3xl border border-brand/30 bg-brand/[0.05] p-5 hover:bg-brand/[0.08] transition-colors"
    >
      <span className="inline-flex w-11 h-11 shrink-0 items-center justify-center rounded-full bg-brand text-white">
        <Images className="w-5 h-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">Share your week</span>
        <span className="block text-sm text-gray-600">
          Post a few photos and a line or two. Everyone you pick gets them by email.
        </span>
      </span>
      <ArrowRight className="w-5 h-5 text-brand shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
