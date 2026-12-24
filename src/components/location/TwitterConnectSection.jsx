import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle, Loader2, MapPin, RefreshCw } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { canUse } from '@/lib/billing';
import { isNativeApp, SITE_URL } from '@/lib/native';

// X profile location: Waldo keeps the location on your X profile set to the
// city you're in. Server side: functions/twitter* and _shared/twitter.ts.
// Hidden until X is set up on the server. Part of Waldo Plus.
const X_QUERY = ['xConnection'];

export default function TwitterConnectSection({ user }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  const { data: conn } = useQuery({
    queryKey: X_QUERY,
    queryFn: async () => (await waldo.functions.invoke('twitterGetConnection', {})).data,
    staleTime: 30_000,
  });

  const run = async (name, fn) => {
    setBusy(name);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ ok: false, text: err.message || 'Something went wrong.' });
    } finally {
      setBusy(null);
      queryClient.invalidateQueries({ queryKey: X_QUERY });
    }
  };

  const connect = () => run('connect', async () => {
    // Sign-in pages don't work well inside the app: connect on the website.
    if (isNativeApp()) {
      window.open(`${SITE_URL}/Share`, '_blank');
      setMessage({ ok: true, text: 'Connect X on waldodays.com in Safari (sign in there if asked), then come back.' });
      return;
    }
    const { data } = await waldo.functions.invoke('twitterOAuthStart', {});
    window.location.assign(data.auth_url);
  });

  const syncNow = () => run('sync', async () => {
    const { data } = await waldo.functions.invoke('twitterSyncLocation', {});
    setMessage({ ok: true, text: `Your X location is now “${data.location}”.` });
  });

  const toggle = (value) => run('toggle', async () => {
    const { data } = await waldo.functions.invoke('twitterToggleAutoSync', { auto_sync: value });
    if (data.sync_error) setMessage({ ok: false, text: data.sync_error });
  });

  const disconnect = () => run('disconnect', async () => {
    await waldo.functions.invoke('twitterDisconnect', {});
    setMessage({ ok: true, text: 'X disconnected. Your X profile keeps the last city until you change it there.' });
  });

  if (!conn || (!conn.available && !conn.connected)) return null;
  const allowed = canUse(user, 'x_sync');

  return (
    <div className="bg-surface rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-2">
        <MapPin className="w-5 h-5 text-brand" />
        <h2 className="font-semibold text-gray-900">X profile location</h2>
      </div>
      <p className="text-sm text-gray-400 mb-5">
        Waldo sets the location on your X profile to the city you&rsquo;re in, like &ldquo;Tel Aviv, Israel&rdquo;, and
        changes it when you arrive somewhere new. Anyone on X can see it. Only the city and country are shared.
      </p>

      {conn.connected && (
        <div className="border border-gray-200 rounded-lg mb-4 p-4 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">@{conn.twitter_username}</p>
              <p className="text-xs text-gray-500">
                {conn.last_synced_location
                  ? <>Showing &ldquo;{conn.last_synced_location}&rdquo;{conn.last_synced_at && <> · updated {formatDistanceToNow(new Date(conn.last_synced_at), { addSuffix: true })}</>}</>
                  : 'Not set yet.'}
              </p>
            </div>
            {allowed && (
              <label className="flex items-center gap-2 text-xs text-gray-500 shrink-0">
                Keep updated
                <Switch checked={!!conn.auto_sync} disabled={!!busy} onCheckedChange={toggle} />
              </label>
            )}
          </div>
          {allowed && conn.last_sync_error && (
            <p className="flex items-start gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {conn.last_sync_error}
            </p>
          )}
          <button type="button" className="text-xs text-gray-500 hover:text-gray-700 hover:underline" disabled={!!busy} onClick={disconnect}>
            {busy === 'disconnect' ? 'Disconnecting…' : 'Disconnect'}
          </button>
        </div>
      )}

      {!allowed ? (
        <p className="text-sm text-gray-600">
          {conn.connected ? 'Updates are paused: this is part of Waldo Plus.' : 'Updating your X location is part of Waldo Plus.'}{' '}
          <Link to="/pricing" className="font-medium text-brand hover:underline">See Waldo Plus</Link>
        </p>
      ) : conn.connected ? (
        <Button size="sm" variant="outline" disabled={!!busy} onClick={syncNow} className="gap-1.5">
          {busy === 'sync' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Update now
        </Button>
      ) : (
        <Button size="sm" disabled={!!busy} onClick={connect} className="gap-1.5">
          {busy === 'connect' && <Loader2 className="w-4 h-4 animate-spin" />} Connect X
        </Button>
      )}

      {message && (
        <p className={`flex items-start gap-1.5 text-sm mt-3 ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
          {message.ok ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
          {message.text}
        </p>
      )}
    </div>
  );
}
