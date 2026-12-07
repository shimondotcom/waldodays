import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNowStrict, isSameMonth, isSameYear, isThisYear, parseISO } from 'date-fns';
import { Loader2, MapPin, Plus, UserPlus } from 'lucide-react';
import { supabase, waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DeliveryBadge, DeliveryReportDialog } from '@/components/delivery/DeliveryReport';
import SendToMoreDialog from '@/components/delivery/SendToMoreDialog';
import GetStarted from '@/components/updates/GetStarted';
import Composer from '@/components/updates/Composer';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
const FILTERS = [
  ['all', 'All'],
  ['received', 'From your people'],
  ['mine', 'From you'],
];

// Updates: photo updates and trips, yours and your connections', newest
// first, with no ranking (see waldo_feed in supabase/migrations). New updates are written in the Composer, opened
// from the + button (or /Updates?compose=1, used by emails and nudges).
export default function Updates() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [composing, setComposing] = useState(false);
  const [filter, setFilter] = useState('all');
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

  const feed = useInfiniteQuery({
    queryKey: ['feed', user?.id],
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('waldo_feed', { p_before: pageParam, p_limit: PAGE_SIZE });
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

  const shown = posts.filter((p) => filter === 'all' || (filter === 'mine' ? p.is_mine : !p.is_mine));

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-ink">Updates</h1>
          <p className="mt-2 text-gray-600">Photos and trips from you and your people, newest first.</p>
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

      {posts.length > 0 && (
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1">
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
        </div>
      )}

      {feed.isLoading ? (
        <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
      ) : feed.isError ? (
        <p className="text-sm text-gray-500">Couldn&rsquo;t load your updates. Pull down to try again.</p>
      ) : shown.length === 0 ? (
        <EmptyFeed filter={filter} onCompose={() => setComposing(true)} />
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

      <Composer open={composing} onOpenChange={setComposing} />
      <DeliveryReportDialog post={report?.post} trip={report?.trip} open={!!report} onOpenChange={(open) => !open && setReport(null)} />
      <SendToMoreDialog post={morePost} open={!!morePost} onOpenChange={(open) => !open && setMorePost(null)} />
    </div>
  );
}

function when(iso) {
  const date = parseISO(iso);
  if (Date.now() - date.getTime() < 7 * 24 * 3600e3) return `${formatDistanceToNowStrict(date)} ago`;
  return format(date, isThisYear(date) ? 'MMM d' : 'MMM d, yyyy');
}

// "Mar 3 – 10", "Mar 28 – Apr 2", "Dec 28, 2026 – Jan 4, 2027"
function tripDates(startIso, endIso) {
  const start = parseISO(startIso);
  const end = endIso ? parseISO(endIso) : start;
  const sameYear = isSameYear(start, end);
  const withYear = !sameYear || !isThisYear(start);
  if (startIso === (endIso || startIso)) return format(start, withYear ? 'MMM d, yyyy' : 'MMM d');
  if (sameYear && isSameMonth(start, end)) return `${format(start, 'MMM d')} – ${format(end, withYear ? 'd, yyyy' : 'd')}`;
  return `${format(start, withYear && !sameYear ? 'MMM d, yyyy' : 'MMM d')} – ${format(end, withYear ? 'MMM d, yyyy' : 'MMM d')}`;
}

function tripStatus(startIso, endIso) {
  const today = format(new Date(), 'yyyy-MM-dd');
  if (startIso > today) return ['Upcoming', 'bg-sky-50 text-sky-700'];
  if ((endIso || startIso) >= today) return ['There now', 'bg-emerald-50 text-emerald-700'];
  return null;
}

function TripPlace({ post }) {
  const place = [post.city, post.country].filter(Boolean).join(', ');
  const status = tripStatus(post.start_date, post.end_date);
  return (
    <div className="mx-4 mt-3 flex items-start gap-3 rounded-2xl bg-paper px-4 py-3">
      <MapPin className="w-5 h-5 text-brand mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink leading-snug">{place}</p>
        <p className="text-sm text-gray-600">{tripDates(post.start_date, post.end_date)}</p>
      </div>
      {status && <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', status[1])}>{status[0]}</span>}
    </div>
  );
}

function PostCard({ post, user, summary, insights, onReport, onSendMore }) {
  const images = Array.isArray(post.images) ? post.images : [];
  const name = post.is_mine ? 'You' : post.sender_name || 'Someone';
  const avatar = post.is_mine ? user?.avatar : post.sender_avatar;
  const initial = ((post.is_mine ? user?.display_name || user?.full_name : post.sender_name) || '?').trim().charAt(0).toUpperCase();

  return (
    <article className="rounded-3xl border border-gray-200 bg-surface overflow-hidden">
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar className="w-10 h-10">
          <AvatarImage src={avatar} alt="" />
          <AvatarFallback className="bg-ink text-paper text-sm font-semibold">{initial}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink truncate">{name}</p>
          <p className="text-xs text-gray-500">
            {post.kind === 'trip' ? (post.is_mine ? 'Your trip · ' : 'Shared a trip · ') : ''}
            {when(post.created_date)}
            {post.kind === 'post' && post.is_mine && (post.audience ? ` · to ${post.recipient_count} ${post.recipient_count === 1 ? 'person' : 'people'}` : ' · to everyone')}
          </p>
        </div>
        {post.is_mine && (post.status === 'sending' && !summary?.total ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 shrink-0"><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending</span>
        ) : (
          <DeliveryBadge summary={summary} insights={insights} onClick={onReport} className="shrink-0" />
        ))}
      </header>

      {post.kind === 'trip' && <TripPlace post={post} />}

      {post.caption && <p className="px-4 mt-3 text-[15px] leading-relaxed text-ink whitespace-pre-line">{post.caption}</p>}

      {images.length === 1 && (
        <a href={images[0]} target="_blank" rel="noreferrer" className="block mt-3">
          <img src={images[0]} alt="" loading="lazy" className="w-full max-h-[32rem] object-cover bg-gray-100" />
        </a>
      )}
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto snap-x snap-mandatory px-4">
          {images.map((src) => (
            <a key={src} href={src} target="_blank" rel="noreferrer" className="snap-start shrink-0">
              <img src={src} alt="" loading="lazy" className="h-64 w-auto max-w-[80vw] sm:max-w-sm rounded-2xl object-cover bg-gray-100" />
            </a>
          ))}
        </div>
      )}

      <footer className="px-4 pt-3 pb-4">
        {post.kind === 'post' && post.is_mine && post.status !== 'sending' && (
          <button
            type="button"
            onClick={onSendMore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-ink"
          >
            <UserPlus className="w-3.5 h-3.5" />Send to more people
          </button>
        )}
      </footer>
    </article>
  );
}

function EmptyFeed({ filter, onCompose }) {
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
