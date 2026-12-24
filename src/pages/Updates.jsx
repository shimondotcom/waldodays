import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { DeliveryReportDialog } from '@/components/delivery/DeliveryReport';
import SendToMoreDialog from '@/components/delivery/SendToMoreDialog';
import GetStarted from '@/components/updates/GetStarted';
import SpotlightTour from '@/components/onboarding/SpotlightTour';
import { connectGoogleCalendar, pickContacts } from '@/lib/googleConnect';
import Composer from '@/components/updates/Composer';
import PostCard from '@/components/updates/PostCard';
import DeletePostDialog from '@/components/updates/DeletePostDialog';
import { deliverySummariesQuery, feedQuery } from '@/lib/updatesQuery';
import { cn } from '@/lib/utils';
import { CONTACT_EMAILS_ENABLED } from '../../supabase/functions/_shared/plans.js';
import { t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

const FILTERS = [
  ['all', t('All')],
  ['received', t('From your people')],
  ['mine', t('From you')],
];

// Updates: photo updates and trips, yours and your connections', newest first,
// with no ranking (see waldo_feed in supabase/migrations). New updates are
// written in the Composer, opened from the + button (or /Updates?compose=1,
// used by emails and nudges). With contact emails off (plans.js) there is
// nowhere to send one, so the compose buttons are hidden.
//
// New accounts land here, so the first-run tour runs here too (once, then
// users.has_seen_tutorial is set; "Show me around" on Get started replays it).
export default function Updates() {
  const { user } = useAuth();
  const [touring, setTouring] = useState(false);
  const [tourDismissed, setTourDismissed] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [composing, setComposing] = useState(false);
  const [filter, setFilter] = useState('all'); // all / received / mine
  const [report, setReport] = useState(null); // { post } or { trip }
  const [morePost, setMorePost] = useState(null);
  const [deletingPost, setDeletingPost] = useState(null);

  useEffect(() => {
    if (searchParams.get('compose')) {
      if (CONTACT_EMAILS_ENABLED) setComposing(true);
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
    ...feedQuery(user?.id),
    enabled: !!user?.id,
    refetchInterval: (query) => (query.state.data?.pages?.[0]?.some((p) => p.is_mine && p.status === 'sending') ? 4000 : false),
  });
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const sending = posts.some((p) => p.kind === 'post' && p.is_mine && p.status === 'sending');
  const hasMine = posts.some((p) => p.is_mine);
  const hasPosted = posts.some((p) => p.kind === 'post' && p.is_mine);

  const { data: delivery } = useQuery({
    ...deliverySummariesQuery,
    enabled: !!user?.id && hasMine,
    refetchInterval: sending ? 4000 : false,
  });

  // Same query and cache as GoogleCalendarCard.
  const calendar = useQuery({
    queryKey: ['googleCalendar'],
    queryFn: async () => (await waldo.functions.invoke('googleCalendar', { action: 'status' })).data,
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  // Start the tour once the page has what it points at.
  const ready = !!user && !feed.isLoading && !calendar.isLoading;
  useEffect(() => {
    if (ready && !user.has_seen_tutorial && !tourDismissed && !composing) setTouring(true);
  }, [ready, user?.has_seen_tutorial, tourDismissed, composing]);

  const endTour = () => {
    setTouring(false);
    setTourDismissed(true);
    if (!user?.has_seen_tutorial) waldo.auth.updateMe({ has_seen_tutorial: true }).catch(() => {});
  };

  const calendarConnected = !!calendar.data?.connected && calendar.data.status !== 'revoked';
  const tourSteps = [
    {
      title: t('Welcome to Waldo'),
      body: t('Waldo keeps the people you care about up to date: where you’re headed and a few photos from your week. Setting up takes a minute. Here’s how.'),
    },
    {
      target: '[data-tour="calendar"]',
      title: calendarConnected ? t('Your calendar is connected') : t('Connect your calendar'),
      body: calendarConnected
        ? t('Waldo finds trips in your Google Calendar and tells your people the day you arrive. Only the city and dates are shared, never event names.')
        : t('Waldo finds trips in your Google Calendar and tells your people the day you arrive. Only the city and dates are shared, never event names.'),
      action: calendarConnected
        ? undefined
        : {
          label: t('Connect calendar'),
          run: async () => {
            await waldo.auth.updateMe({ has_seen_tutorial: true }).catch(() => {});
            const result = await connectGoogleCalendar({ returnTo: '/Updates' });
            if (result?.message) throw new Error(result.message);
          },
        },
    },
    {
      target: '[data-tour="people"]',
      title: t('Add your people'),
      body: t('Pick friends and family from your contacts, or add them by email. They don’t need an account, and can unsubscribe in one click.'),
      action: reachableCount > 0 ? undefined : {
        label: t('Pick contacts'),
        run: async () => {
          await waldo.auth.updateMe({ has_seen_tutorial: true }).catch(() => {});
          const result = await pickContacts();
          if (result?.denied) throw new Error(t('Turn on Contacts for Waldo in your phone\'s Settings, then try again.'));
        },
      },
    },
    ...(CONTACT_EMAILS_ENABLED ? [{
      target: '[data-tour="new-update"]',
      title: t('Share an update'),
      body: t('Tap here to send a few photos and a line or two. Everyone you’ve added gets it in their inbox.'),
    }] : []),
    {
      target: '[data-tour="nav-Location"]',
      title: t('Your journal'),
      body: t('Every trip lives here, from your calendar or added by hand, along with how many days you’ve spent in each place.'),
    },
    {
      target: '[data-tour="nav-Connections"]',
      title: t('Your people'),
      body: t('See everyone you’ve added and ask where they are.'),
    },
  ];

  const shown = posts.filter((p) => filter === 'all' || (filter === 'mine' ? p.is_mine : !p.is_mine));

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-ink">{t('Updates')}</h1>
          <p className="mt-2 text-gray-600">{t('Photos and trips from you and your people, newest first.')}</p>
        </div>
        {CONTACT_EMAILS_ENABLED && (
        <Button
          onClick={() => setComposing(true)}
          data-tour="new-update"
          className="hidden md:inline-flex bg-brand hover:bg-brand-dark rounded-full px-5 shrink-0"
        >
          <Plus className="w-4 h-4 me-1.5" />{t('New update')}
        </Button>
        )}
      </div>

      {user?.sending_paused_at && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">{t('Sending is paused on your account')}</p>
          <p className="mt-1">
            {tx('{sending_paused_reason} Check the addresses on your <0>Connections</0> page and remove anyone who wouldn’t expect to hear from you, then reply to the email we sent you and we’ll turn it back on.', { sending_paused_reason: user.sending_paused_reason }, [<Link to="/Connections" className="underline" />])}
          </p>
        </div>
      )}

      {!feed.isLoading && !hasPosted && (
        <GetStarted
          peopleCount={reachableCount}
          calendar={calendar.data}
          onCompose={CONTACT_EMAILS_ENABLED ? () => setComposing(true) : undefined}
          onTour={() => setTouring(true)}
        />
      )}

      {touring && <SpotlightTour steps={tourSteps} onClose={endTour} />}

      {posts.length > 0 && (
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
        </div>
      )}

      {feed.isLoading ? (
        <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
      ) : feed.isError ? (
        <p className="text-sm text-gray-500">{t('Couldn’t load your updates. Pull down to try again.')}</p>
      ) : shown.length === 0 ? (
        <EmptyFeed filter={filter} onCompose={CONTACT_EMAILS_ENABLED ? () => setComposing(true) : null} />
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
                onDelete={() => setDeletingPost(post)}
              />
            </li>
          ))}
        </ul>
      )}

      {feed.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" className="rounded-full" disabled={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>
            {feed.isFetchingNextPage ? <Loader2 className="w-4 h-4 animate-spin" /> : t('Show older')}
          </Button>
        </div>
      )}

      {/* The + on phones, above the tab bar. */}
      {CONTACT_EMAILS_ENABLED && (
      <button
        type="button"
        onClick={() => setComposing(true)}
        aria-label={t('New update')}
        data-tour="new-update"
        className="md:hidden fixed end-5 z-40 w-14 h-14 rounded-full bg-brand text-white shadow-lg shadow-brand/30 flex items-center justify-center active:scale-95 transition-transform"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 5rem)' }}
      >
        <Plus className="w-7 h-7" strokeWidth={2.25} />
      </button>
      )}

      <Composer open={composing} onOpenChange={setComposing} />
      <DeliveryReportDialog post={report?.post} trip={report?.trip} open={!!report} onOpenChange={(open) => !open && setReport(null)} />
      <SendToMoreDialog post={morePost} open={!!morePost} onOpenChange={(open) => !open && setMorePost(null)} />
      <DeletePostDialog
        post={deletingPost}
        summary={deletingPost ? delivery?.summaries?.[deletingPost.id] : null}
        open={!!deletingPost}
        onOpenChange={(open) => !open && setDeletingPost(null)}
      />
    </div>
  );
}

function EmptyFeed({ filter, onCompose }) {
  if (filter === 'received') {
    return (
      <p className="py-6 text-sm text-gray-500">
        {t('When people you’re connected with share a trip or an update with you, it shows up here.')}
      </p>
    );
  }
  return (
    <div className="rounded-3xl border border-dashed border-gray-300 p-8 text-center">
      <p className="text-ink font-medium">{t('Nothing here yet')}</p>
      <p className="mt-1 text-sm text-gray-600">{t('Your updates and trips, and the ones your people share with you, will show up here.')}</p>
      {onCompose && (
        <Button onClick={onCompose} className="mt-4 bg-brand hover:bg-brand-dark rounded-full px-5">
          <Plus className="w-4 h-4 me-1.5" />{t('New update')}
        </Button>
      )}
    </div>
  );
}
