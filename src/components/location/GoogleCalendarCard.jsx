import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow, format, parseISO } from 'date-fns';
import { CalendarDays, Loader2, RefreshCw, CheckCircle, AlertTriangle } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';

// Google Calendar on the Journal page: connect, choose whether found trips are
// shared straight away, review the ones waiting, sync now, disconnect.
// Server side: functions/googleCalendarConnect and functions/googleCalendar.
export default function GoogleCalendarCard({ locations = [], onShareTrip, onDismissTrip }) {
  const queryClient = useQueryClient();
  const [autoShare, setAutoShare] = useState(true);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  const { data: status, isLoading } = useQuery({
    queryKey: ['googleCalendar'],
    queryFn: async () => (await waldo.functions.invoke('googleCalendar', { action: 'status' })).data,
    staleTime: 30_000,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['googleCalendar'] });
    queryClient.invalidateQueries({ queryKey: ['myLocations'] });
  };

  const run = async (name, fn) => {
    setBusy(name);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ ok: false, text: err.message || 'Something went wrong.' });
    } finally {
      setBusy(null);
    }
  };

  const connect = () => run('connect', async () => {
    const { data } = await waldo.functions.invoke('googleCalendarConnect', { action: 'start', auto_share: autoShare });
    window.location.assign(data.auth_url);
  });

  const syncNow = () => run('sync', async () => {
    const { data } = await waldo.functions.invoke('googleCalendar', { action: 'sync' });
    setMessage({ ok: true, text: data.summary ? describeSync(data.summary) : 'Your calendar is up to date.' });
    refresh();
  });

  const toggleAutoShare = (value) => run('settings', async () => {
    queryClient.setQueryData(['googleCalendar'], (old) => ({ ...old, auto_share: value }));
    await waldo.functions.invoke('googleCalendar', { action: 'settings', auto_share: value });
  });

  const disconnect = () => run('disconnect', async () => {
    await waldo.functions.invoke('googleCalendar', { action: 'disconnect' });
    setMessage({ ok: true, text: 'Disconnected. Trips already in your journal stay there.' });
    refresh();
  });

  if (isLoading || !status) return null;
  if (!status.connected && !status.available) return null;

  const today = new Date().toISOString().slice(0, 10);
  const toReview = locations.filter((l) => l.needs_review && l.source === 'google_calendar' && (l.end_date || today) >= today);
  const needsReconnect = status.connected && status.status === 'revoked';

  return (
    <div className="bg-surface rounded-2xl border border-gray-200 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand/10 flex items-center justify-center shrink-0">
          <CalendarDays className="w-5 h-5 text-brand" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-ink">Google Calendar</h2>

          {!status.connected ? (
            <>
              <p className="text-sm text-gray-500 mt-1">
                Waldo finds your trips in your calendar (flights, hotel stays, trips you've blocked out)
                and adds them to your journal. On the day you arrive, your people get an email.
              </p>
              <label className="flex items-center justify-between gap-4 mt-4 py-3 border-t border-gray-100 cursor-pointer">
                <span>
                  <span className="block text-sm font-medium text-gray-900">Share trips automatically</span>
                  <span className="block text-xs text-gray-400">
                    {autoShare
                      ? 'Your people hear about each trip on the day you arrive.'
                      : "Trips wait here until you tap Share. Nothing goes out without you."}
                  </span>
                </span>
                <Switch checked={autoShare} onCheckedChange={setAutoShare} />
              </label>
              <Button onClick={connect} disabled={busy === 'connect'} className="mt-2 bg-brand hover:bg-brand-dark gap-2">
                {busy === 'connect' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarDays className="w-4 h-4" />}
                Connect Google Calendar
              </Button>
              <p className="text-xs text-gray-400 mt-3">
                Waldo only reads your events, and only the city and dates of a trip are ever shared, never event names or who you're with.
              </p>
            </>
          ) : needsReconnect ? (
            <>
              <p className="text-sm text-amber-700 mt-1 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Waldo can't read your calendar any more. Connect it again to keep your trips coming in.
              </p>
              <div className="flex items-center gap-3 mt-3">
                <Button onClick={connect} disabled={busy === 'connect'} className="bg-brand hover:bg-brand-dark gap-2">
                  {busy === 'connect' && <Loader2 className="w-4 h-4 animate-spin" />}
                  Reconnect
                </Button>
                <button onClick={disconnect} className="text-xs text-gray-400 hover:text-red-500">Disconnect</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-500 mt-1">
                Connected{status.google_email ? <> as <span className="text-gray-700">{status.google_email}</span></> : null}
                {status.last_synced_at ? ` · checked ${formatDistanceToNow(parseISO(status.last_synced_at), { addSuffix: true })}` : ''}
              </p>
              {status.last_error && (
                <p className="text-xs text-amber-700 mt-1">Last check didn't finish: {status.last_error}</p>
              )}

              {toReview.length > 0 && (
                <div className="mt-4 rounded-xl border border-gray-200 divide-y divide-gray-100">
                  <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500 bg-gray-50 rounded-t-xl">
                    Found in your calendar
                  </p>
                  {toReview.map((trip) => (
                    <div key={trip.id} className="px-4 py-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{trip.city}, {trip.country}</p>
                        <p className="text-xs text-gray-400">{formatRange(trip.start_date, trip.end_date)}</p>
                      </div>
                      <Button size="sm" className="bg-brand hover:bg-brand-dark" onClick={() => onShareTrip?.(trip)}>Share</Button>
                      <button className="text-xs text-gray-400 hover:text-red-500" onClick={() => onDismissTrip?.(trip)}>
                        Not this one
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <LastSyncReport summary={status.last_summary} />

              <label className="flex items-center justify-between gap-4 mt-4 py-3 border-t border-gray-100 cursor-pointer">
                <span>
                  <span className="block text-sm font-medium text-gray-900">Share trips automatically</span>
                  <span className="block text-xs text-gray-400">
                    {status.auto_share
                      ? 'New trips from your calendar are shared on the day you arrive.'
                      : 'New trips wait above until you tap Share.'}
                  </span>
                </span>
                <Switch checked={!!status.auto_share} onCheckedChange={toggleAutoShare} disabled={busy === 'settings'} />
              </label>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-100">
                <Button variant="outline" size="sm" onClick={syncNow} disabled={busy === 'sync'} className="gap-1.5">
                  {busy === 'sync' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Check now
                </Button>
                <button onClick={disconnect} disabled={busy === 'disconnect'} className="text-xs text-gray-400 hover:text-red-500">
                  Disconnect
                </button>
              </div>
            </>
          )}

          {message && (
            <p className={`mt-3 text-sm flex items-center gap-1.5 ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
              {message.ok ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              {message.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function describeSync(summary) {
  const { added = 0, updated = 0, removed = 0, toReview = 0 } = summary || {};
  if (!added && !updated && !removed) return 'No new trips in your calendar.';
  const parts = [];
  if (added) parts.push(`added ${added} trip${added === 1 ? '' : 's'}`);
  if (updated) parts.push(`updated ${updated}`);
  if (removed) parts.push(`removed ${removed} cancelled`);
  let text = parts.join(', ');
  text = text.charAt(0).toUpperCase() + text.slice(1) + '.';
  if (toReview) text += ` ${toReview} waiting for you to share.`;
  return text;
}

// Why each trip found in the last check did or didn't reach the journal.
const OUTCOMES = {
  added: { label: 'Added', tone: 'text-green-700' },
  to_review: { label: 'Waiting for you', tone: 'text-green-700' },
  updated: { label: 'Updated', tone: 'text-green-700' },
  unchanged: { label: 'In your journal', tone: 'text-gray-500' },
  kept_your_edit: { label: 'Kept your edit', tone: 'text-gray-500' },
  dismissed: { label: 'You said not this one', tone: 'text-gray-400' },
  overlaps_your_trip: { label: 'You already logged these days', tone: 'text-gray-400' },
  at_home: { label: 'At home', tone: 'text-gray-400' },
  place_not_found: { label: "Couldn't find the place", tone: 'text-amber-700' },
};

function LastSyncReport({ summary }) {
  const [open, setOpen] = useState(false);
  const trips = summary?.trips || [];
  if (!summary || !Array.isArray(summary.trips)) return null;

  return (
    <div className="mt-4 rounded-xl border border-gray-200">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-gray-500 bg-gray-50 rounded-xl"
      >
        <span>Last check: {trips.length ? `${trips.length} trip${trips.length === 1 ? '' : 's'} in your calendar` : 'no trips in your calendar'}</span>
        <span className="normal-case font-medium text-brand">{trips.length ? (open ? 'Hide' : 'Show') : ''}</span>
      </button>
      {open && trips.length > 0 && (
        <div className="divide-y divide-gray-100 border-t border-gray-100 max-h-80 overflow-y-auto">
          {trips.map((trip, i) => {
            const outcome = OUTCOMES[trip.outcome] || { label: trip.outcome, tone: 'text-gray-500' };
            return (
              <div key={`${trip.start}-${i}`} className="px-4 py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {[trip.city, trip.country].filter(Boolean).join(', ') || 'Unknown place'}
                  </p>
                  <span className={`text-xs shrink-0 ${outcome.tone}`}>{outcome.label}</span>
                </div>
                <p className="text-xs text-gray-400 truncate">
                  {formatRange(trip.start, trip.end)}
                  {trip.titles?.length ? ` · ${trip.titles.join(' · ')}` : ''}
                </p>
                {trip.your_trip && <p className="text-xs text-gray-400 truncate">Your entry: {trip.your_trip}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatRange(start, end) {
  if (!end || end === start) return format(parseISO(start), 'EEE d MMM yyyy');
  return `${format(parseISO(start), 'd MMM')} – ${format(parseISO(end), 'd MMM yyyy')}`;
}
