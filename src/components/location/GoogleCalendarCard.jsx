import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow, format, parseISO } from 'date-fns';
import { CalendarDays, Loader2, RefreshCw, CheckCircle, AlertTriangle, Plus } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { createPageUrl } from '@/utils';
import { isNativeApp, SITE_URL } from '@/lib/native';

// Google Calendar: connect one or more Google accounts (a work calendar and a
// personal one), choose whether found trips are shared straight away, review
// the ones waiting, sync now, reconnect or disconnect each account.
// Server side: functions/googleCalendarConnect and functions/googleCalendar.
//
// placement="journal" (the Journal page) only shows up when there's something
// to do: connect, reconnect, or trips waiting to be shared. Once a calendar is
// connected and working, it's managed from placement="settings" (Profile).
export default function GoogleCalendarCard({ locations = [], onShareTrip, onDismissTrip, placement = 'journal' }) {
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

  // loginHint: reconnect that Google account (preselected in Google's chooser).
  const connect = (loginHint) => run(loginHint ? `connect:${loginHint}` : 'connect', async () => {
    // Google blocks its sign-in inside apps: in the iOS/Android app, connect on
    // the website instead (Safari opens). The connection is saved on the server,
    // so the app shows it once it's done.
    if (isNativeApp()) {
      window.open(`${SITE_URL}/Location`, '_blank');
      setMessage({ ok: true, text: 'Connect your calendar on waldo.community in Safari (sign in there if asked), then come back.' });
      return;
    }
    const share = status?.connected ? !!status.auto_share : autoShare;
    const { data } = await waldo.functions.invoke('googleCalendarConnect', {
      action: 'start', auto_share: share, ...(typeof loginHint === 'string' ? { login_hint: loginHint } : {}),
    });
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

  // account: one of status.accounts, or none for all of them.
  const disconnect = (account) => {
    const others = (status?.accounts || []).filter((a) => a.id !== account?.id);
    const question = account && others.length
      ? `Stop reading ${account.google_email}? Trips from it already in your journal stay there.`
      : "Waldo needs a calendar to work, so you'll be asked to connect one again. Trips already in your journal stay there. Disconnect?";
    if (!window.confirm(question)) return;
    return run(account ? `disconnect:${account.id}` : 'disconnect', async () => {
      await waldo.functions.invoke('googleCalendar', { action: 'disconnect', ...(account ? { id: account.id } : {}) });
      refresh();
    });
  };

  if (isLoading || !status) return null;
  if (!status.connected && !status.available) return null;

  const today = new Date().toISOString().slice(0, 10);
  const toReview = locations.filter((l) => l.needs_review && l.source === 'google_calendar' && (l.end_date || today) >= today);
  const needsReconnect = status.connected && status.status === 'revoked';
  const accounts = status.accounts || (status.connected ? [{ id: null, google_email: status.google_email, status: status.status }] : []);
  const lost = accounts.filter((a) => a.status === 'revoked');
  const onJournal = placement === 'journal';
  // Connected and working: nothing for the journal to show unless trips are
  // waiting, an account needs connecting again (or a message from an action
  // taken here is still on screen).
  if (onJournal && status.connected && !needsReconnect && !lost.length && toReview.length === 0 && !message) return null;
  const showReview = onJournal && toReview.length > 0;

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
              <Button onClick={() => connect()} disabled={busy === 'connect'} className="mt-2 bg-brand hover:bg-brand-dark gap-2">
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
                <Button onClick={() => connect(accounts[0]?.google_email)} disabled={!!busy?.startsWith('connect')} className="bg-brand hover:bg-brand-dark gap-2">
                  {busy?.startsWith('connect') && <Loader2 className="w-4 h-4 animate-spin" />}
                  Reconnect
                </Button>
                <button onClick={() => disconnect()} className="text-xs text-gray-400 hover:text-red-500">Disconnect</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-500 mt-1">
                {accounts.length === 1 && accounts[0].google_email
                  ? <>Connected as <span className="text-gray-700">{accounts[0].google_email}</span></>
                  : `${accounts.length} Google accounts connected`}
                {status.last_synced_at ? ` · checked ${formatDistanceToNow(parseISO(status.last_synced_at), { addSuffix: true })}` : ''}
              </p>

              {(accounts.length > 1 || lost.length > 0) && (
                <ul className="mt-3 rounded-xl border border-gray-200 divide-y divide-gray-100">
                  {accounts.map((a) => (
                    <li key={a.id || a.google_email} className="px-4 py-2.5 flex items-center gap-3">
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm text-gray-800 truncate">{a.google_email}</span>
                        {a.status === 'revoked' && (
                          <span className="block text-xs text-amber-700">Waldo can't read this calendar any more.</span>
                        )}
                      </span>
                      {a.status === 'revoked' && (
                        <Button size="sm" onClick={() => connect(a.google_email)} disabled={!!busy?.startsWith('connect')} className="bg-brand hover:bg-brand-dark gap-1.5">
                          {busy === `connect:${a.google_email}` && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Reconnect
                        </Button>
                      )}
                      {!onJournal && a.id && accounts.length > 1 && (
                        <button onClick={() => disconnect(a)} disabled={busy === `disconnect:${a.id}`} className="text-xs text-gray-400 hover:text-red-500">
                          Disconnect
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {status.last_summary && !message && !onJournal && (
                <p className="text-xs text-gray-400 mt-1">Last check: {describeSync(status.last_summary)}</p>
              )}
              {status.last_error && !onJournal && (
                <p className="text-xs text-amber-700 mt-1">Last check didn't finish: {status.last_error}</p>
              )}

              {showReview && (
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

              {onJournal ? (
                <p className="text-xs text-gray-400 mt-3">
                  Sharing and sync settings are in{' '}
                  <Link to={createPageUrl('Profile')} className="text-gray-600 underline hover:text-brand">Settings</Link>.
                </p>
              ) : (<>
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
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={syncNow} disabled={busy === 'sync'} className="gap-1.5">
                    {busy === 'sync' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    Check now
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => connect()} disabled={busy === 'connect'} className="gap-1.5">
                    {busy === 'connect' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    Add another Google account
                  </Button>
                </div>
                <button onClick={() => disconnect()} disabled={busy === 'disconnect'} className="text-xs text-gray-400 hover:text-red-500">
                  {accounts.length > 1 ? 'Disconnect all' : 'Disconnect'}
                </button>
              </div>
              </>)}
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
  if (!added && !updated && !removed) return explainNothingNew(summary);
  const parts = [];
  if (added) parts.push(`added ${added} trip${added === 1 ? '' : 's'}`);
  if (updated) parts.push(`updated ${updated}`);
  if (removed) parts.push(`removed ${removed} cancelled`);
  let text = parts.join(', ');
  text = text.charAt(0).toUpperCase() + text.slice(1) + '.';
  if (toReview) text += ` ${toReview} waiting for you to share.`;
  return text;
}

function formatRange(start, end) {
  if (!end || end === start) return format(parseISO(start), 'EEE d MMM yyyy');
  return `${format(parseISO(start), 'd MMM')} – ${format(parseISO(end), 'd MMM yyyy')}`;
}

// Why a sync added nothing, from the counts the server keeps (never titles).
export function explainNothingNew(summary) {
  if (!summary || summary.events == null) return 'No new trips in your calendar.';
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const read = `Checked ${plural(summary.events, 'event')} in ${plural(summary.calendars || 1, 'calendar')}`;
  if (!summary.signals) return `${read} and found nothing that says where you were (a flight, a hotel stay, a trip, or a meeting with an address).`;
  const parts = [];
  if (summary.alreadyInJournal) parts.push(`${summary.alreadyInJournal} already in your journal`);
  if (summary.atHome) parts.push(`${summary.atHome} in your home city`);
  if (summary.unplaced) parts.push(`${summary.unplaced} with no place Waldo could find`);
  if (summary.dismissed) parts.push(`${summary.dismissed} you removed before`);
  if (summary.pending) parts.push(`${plural(summary.pending, 'place')} still to look up next check`);
  return `${read}. Found ${plural(summary.signals, 'event')} with a place, nothing new to add${parts.length ? `: ${parts.join(', ')}` : ''}. Days you logged yourself are never changed.`;
}
