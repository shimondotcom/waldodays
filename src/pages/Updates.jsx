import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { supabase, waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { DeliveryReportDialog } from '@/components/delivery/DeliveryReport';
import SendToMoreDialog from '@/components/delivery/SendToMoreDialog';
import GetStarted from '@/components/updates/GetStarted';
import Composer from '@/components/updates/Composer';
import PostCard from '@/components/updates/PostCard';
import GroupIcon from '@/components/groups/GroupIcon';
import { groupsApi } from '@/lib/groups';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
const FILTERS = [
  ['all', 'All'],
  ['received', 'From your people'],
  ['mine', 'From you'],
];

// Updates: photo updates and trips, yours and your connections', plus updates
// posted in your groups, newest first, with no ranking (see waldo_feed in
// supabase/migrations). A group chip shows only that group's updates. New updates are written in the Composer, opened
// from the + button (or /Updates?compose=1, used by emails and nudges).
export default function Updates() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [composing, setComposing] = useState(false);
  const [filter, setFilter] = useState('all'); // all / received / mine / group:<id>
  const groupId = filter.startsWith('group:') ? filter.slice(6) : null;
  const [report, setReport] = useState(null); // { post } or { trip }
  const [morePost, setMorePost] = useState(null);

  useEffect(() => {
    if (searchParams.get('compose')) {
      setComposing(true);
      const next = new URLSearchParams(searchParams);
      next.delete('compose');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data: connections = [] } = useQuery({
    queryKey: ['myConnections', user?.id],
    queryFn: () => waldo.entities.Connection.filter({ user_id: user.id }, 'first_name'),
    enabled: !!user?.id,
  });
  const reachableCount = useMemo(() => connections.filter((c) => c.connected_user_email).length, [connections]);

  const { data: myGroups = [] } = useQuery({
    queryKey: ['myGroups', user?.id],
    queryFn: groupsApi.mine,
    enabled: !!user?.id,
  });
  const activeGroups = myGroups.filter((g) => g.my_status === 'active');

  const feed = useInfiniteQuery({
    queryKey: ['feed', user?.id, groupId],
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('waldo_feed', { p_before: pageParam, p_limit: PAGE_SIZE, p_group_id: groupId });
      if (error) throw error;
      return data || [];
    },
    initialPageParam: null,
    getNextPageParam: (last) => (last.length === PAGE_SIZE ? last[last.length - 1].created_date : undefined),
    enabled: !!user?.id,
    refetchInterval: (query) => (query.state.data?.pages?.[0]?.some((p) => p.is_mine && p.status === 'sending') ? 4000 : false),
  });
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const sending = posts.some((p) => p.kind === 'post' && p.is_mine && p.status === 'sending');
  const hasMine = posts.some((p) => p.is_mine);
  const hasPosted = posts.some((p) => p.kind === 'post' && p.is_mine);

  const { data: delivery } = useQuery({
    queryKey: ['deliverySummaries'],
    queryFn: async () => (await waldo.functions.invoke('getDeliveryReport', {})).data,
    enabled: !!user?.id && hasMine,
    staleTime: 15_000,
    refetchInterval: sending ? 4000 : false,
  });

  const shown = posts.filter((p) => filter === 'all' || groupId || (filter === 'mine' ? p.is_mine : !p.is_mine));

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-ink">Updates</h1>
          <p className="mt-2 text-gray-600">Photos and trips from you, your people and your groups, newest first.</p>
        </div>
        <Button
          onClick={() => setComposing(true)}
          className="hidden md:inline-flex bg-brand hover:bg-brand-dark rounded-full px-5 shrink-0"
        >
          <Plus className="w-4 h-4 mr-1.5" />New update
        </Button>
      </div>

      {user?.sending_paused_at && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Sending is paused on your account</p>
          <p className="mt-1">
            {user.sending_paused_reason} Check the addresses on your <Link to="/Connections" className="underline">Connections</Link> page
            and remove anyone who wouldn&rsquo;t expect to hear from you, then reply to the email we sent you and we&rsquo;ll turn it back on.
          </p>
        </div>
      )}

      {!feed.isLoading && !hasPosted && <GetStarted peopleCount={reachableCount} onCompose={() => setComposing(true)} />}

      {(posts.length > 0 || groupId) && (
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-sm border whitespace-nowrap transition-colors',
                filter === value ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
              )}
            >
              {label}
            </button>
          ))}
          {activeGroups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setFilter(`group:${g.id}`)}
              className={cn(
                'pl-1.5 pr-3.5 py-1 rounded-full text-sm border whitespace-nowrap transition-colors inline-flex items-center gap-1.5',
                filter === `group:${g.id}` ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
              )}
            >
              <GroupIcon group={g} className="w-5 h-5 text-[10px]" rounded="rounded-full" />
              {g.name}
            </button>
          ))}
        </div>
      )}

      {feed.isLoading ? (
        <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
      ) : feed.isError ? (
        <p className="text-sm text-gray-500">Couldn&rsquo;t load your updates. Pull down to try again.</p>
      ) : shown.length === 0 ? (
        <EmptyFeed filter={groupId ? 'group' : filter} onCompose={() => setComposing(true)} />
      ) : (
        <ul className="space-y-4">
          {shown.map((post) => (
            <li key={`${post.kind}-${post.id}`}>
              <PostCard
                post={post}
                user={user}
                summary={delivery?.summaries?.[post.id]}
                insights={!!delivery?.insights}
                onReport={() => setReport(post.kind === 'trip' ? { trip: post } : { post })}
                onSendMore={() => setMorePost(post)}
              />
            </li>
          ))}
        </ul>
      )}

      {feed.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" className="rounded-full" disabled={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>
            {feed.isFetchingNextPage ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Show older'}
          </Button>
        </div>
      )}

      {/* The + on phones, above the tab bar. */}
      <button
        type="button"
        onClick={() => setComposing(true)}
        aria-label="New update"
        className="md:hidden fixed right-5 z-40 w-14 h-14 rounded-full bg-brand text-white shadow-lg shadow-brand/30 flex items-center justify-center active:scale-95 transition-transform"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 5rem)' }}
      >
        <Plus className="w-7 h-7" strokeWidth={2.25} />
      </button>

      <Composer open={composing} onOpenChange={setComposing} groupId={groupId} />
      <DeliveryReportDialog post={report?.post} trip={report?.trip} open={!!report} onOpenChange={(open) => !open && setReport(null)} />
      <SendToMoreDialog post={morePost} open={!!morePost} onOpenChange={(open) => !open && setMorePost(null)} />
    </div>
  );
}

function EmptyFeed({ filter, onCompose }) {
  if (filter === 'group') {
    return <p className="py-6 text-sm text-gray-500">Nothing posted in this group yet.</p>;
  }
  if (filter === 'received') {
    return (
      <p className="py-6 text-sm text-gray-500">
        When people you&rsquo;re connected with share a trip or an update with you, it shows up here.
      </p>
    );
  }
  return (
    <div className="rounded-3xl border border-dashed border-gray-300 p-8 text-center">
      <p className="text-ink font-medium">Nothing here yet</p>
      <p className="mt-1 text-sm text-gray-600">Your updates and trips, and the ones your people share with you, will show up here.</p>
      <Button onClick={onCompose} className="mt-4 bg-brand hover:bg-brand-dark rounded-full px-5">
        <Plus className="w-4 h-4 mr-1.5" />New update
      </Button>
    </div>
  );
}
