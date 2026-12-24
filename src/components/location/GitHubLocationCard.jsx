import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, CheckCircle, Github, Loader2, RefreshCw } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { isNativeApp, SITE_URL } from '@/lib/native';
import { WORK_STATUS_QUERY } from './WorkChatCard';

// GitHub profile location: Waldo keeps the location on your GitHub profile set
// to the city you're in. Server side it shares functions/workStatus with Slack.
// Hidden until GitHub is set up on the server.
export default function GitHubLocationCard() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  const { data } = useQuery({
    queryKey: WORK_STATUS_QUERY,
    queryFn: async () => (await waldo.functions.invoke('workStatus', { action: 'status' })).data,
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
      queryClient.invalidateQueries({ queryKey: WORK_STATUS_QUERY });
    }
  };
  const invoke = async (body) => (await waldo.functions.invoke('workStatus', body)).data;

  const connect = () => run('connect', async () => {
    // Sign-in pages don't work well inside the app: connect on the website.
    if (isNativeApp()) {
      window.open(`${SITE_URL}/Share`, '_blank');
      setMessage({ ok: true, text: 'Connect GitHub on waldodays.com in Safari (sign in there if asked), then come back.' });
      return;
    }
    window.location.assign((await invoke({ action: 'start', provider: 'github' })).auth_url);
  });

  const syncNow = () => run('sync', async () => {
    const { results } = await invoke({ action: 'sync', providers: ['github'] });
    const result = results?.[0];
    if (result?.status === 'synced') setMessage({ ok: true, text: `Your GitHub location is now “${result.text}”.` });
    else if (result?.status === 'no_location') setMessage({ ok: false, text: 'Add a trip first: Waldo shows the city you\'re in today, or the last one you were in.' });
    else setMessage({ ok: false, text: result?.error || 'GitHub isn\'t connected.' });
  });

  const toggle = (id, value) => run('toggle', async () => {
    const res = await invoke({ action: 'settings', id, auto_sync: value });
    if (res.sync_error) setMessage({ ok: false, text: res.sync_error });
  });

  const disconnect = (id) => run('disconnect', async () => {
    await invoke({ action: 'disconnect', id });
    setMessage({ ok: true, text: 'GitHub disconnected. Your GitHub profile keeps the last city until you change it there.' });
  });

  const conn = data?.connections?.find((c) => c.provider === 'github');
  if (!data || (!data.providers?.github && !conn)) return null;

  return (
    <div className="bg-surface rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-2">
        <Github className="w-5 h-5 text-brand" />
        <h2 className="font-semibold text-gray-900">GitHub profile location</h2>
      </div>
      <p className="text-sm text-gray-400 mb-5">
        Waldo sets the location on your GitHub profile to the city you&rsquo;re in, like &ldquo;Tel Aviv, Israel&rdquo;,
        and changes it when you arrive somewhere new. It replaces what&rsquo;s there now, and anyone on GitHub can see
        it. Only the city and country are shared, and Waldo can&rsquo;t see your code.
      </p>

      {conn && (
        <div className="border border-gray-200 rounded-lg mb-4 p-4 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">@{conn.account_name}</p>
              <p className="text-xs text-gray-500">
                {conn.last_synced_status
                  ? <>Showing &ldquo;{conn.last_synced_status}&rdquo;{conn.last_synced_at && <> · updated {formatDistanceToNow(new Date(conn.last_synced_at), { addSuffix: true })}</>}</>
                  : 'Not set yet.'}
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-500 shrink-0">
              Keep updated
              <Switch checked={!!conn.auto_sync} disabled={!!busy} onCheckedChange={(v) => toggle(conn.id, v)} />
            </label>
          </div>
          {conn.status !== 'active' && conn.last_sync_error && (
            <p className="flex items-start gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {conn.last_sync_error}
            </p>
          )}
          <button type="button" className="text-xs text-gray-500 hover:text-gray-700 hover:underline" disabled={!!busy} onClick={() => disconnect(conn.id)}>
            {busy === 'disconnect' ? 'Disconnecting…' : 'Disconnect'}
          </button>
        </div>
      )}

      {!conn || conn.status === 'revoked' ? (
        <Button size="sm" disabled={!!busy} onClick={connect} className="gap-1.5">
          {busy === 'connect' && <Loader2 className="w-4 h-4 animate-spin" />} {conn ? 'Reconnect GitHub' : 'Connect GitHub'}
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled={!!busy} onClick={syncNow} className="gap-1.5">
          {busy === 'sync' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Update now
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
