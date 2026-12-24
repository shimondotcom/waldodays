import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { MessageSquare, Loader2, RefreshCw, CheckCircle, AlertTriangle } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { isNativeApp, SITE_URL } from '@/lib/native';

// Work chat status: Waldo keeps your Slack status and Roam status bubble set
// to the city you're in, so your team can see where you are. Server side:
// functions/workStatus (this card) and functions/syncWorkStatus (on trip
// changes and hourly). Hidden until at least one app is set up on the server.
const APPS = {
  slack: { name: 'Slack', where: 'your Slack status' },
  roam: { name: 'Roam', where: 'the bubble on your Roam seat' },
};

// The Slack status is stored as ":flag-il: Tel Aviv, Israel"; show the text.
const shown = (s) => (s || '').replace(/^:[^:\s]+:\s*/, '');

export const WORK_STATUS_QUERY = ['workStatus'];

export default function WorkChatCard() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  const { data, isLoading } = useQuery({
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
    }
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: WORK_STATUS_QUERY });

  const connect = (provider) => run(`connect:${provider}`, async () => {
    // Sign-in pages don't work well inside the app: connect on the website.
    if (isNativeApp()) {
      window.open(`${SITE_URL}/Share`, '_blank');
      setMessage({ ok: true, text: `Connect ${APPS[provider].name} on waldodays.com in Safari (sign in there if asked), then come back.` });
      return;
    }
    const { data: res } = await waldo.functions.invoke('workStatus', { action: 'start', provider });
    window.location.assign(res.auth_url);
  });

  const syncNow = () => run('sync', async () => {
    const { data: res } = await waldo.functions.invoke('workStatus', { action: 'sync', providers: Object.keys(APPS) });
    const failed = (res.results || []).filter((r) => r.status === 'error');
    const none = (res.results || []).some((r) => r.status === 'no_location');
    setMessage(failed.length
      ? { ok: false, text: failed[0].error }
      : none
        ? { ok: false, text: 'Add a trip first: Waldo shows the city you\'re in today, or the last one you were in.' }
        : { ok: true, text: 'Your status is up to date.' });
    refresh();
  });

  const toggle = (conn, value) => run(`settings:${conn.id}`, async () => {
    queryClient.setQueryData(WORK_STATUS_QUERY, (old) => ({
      ...old, connections: old.connections.map((c) => (c.id === conn.id ? { ...c, auto_sync: value } : c)),
    }));
    const { data: res } = await waldo.functions.invoke('workStatus', { action: 'settings', id: conn.id, auto_sync: value });
    if (res.sync_error) setMessage({ ok: false, text: res.sync_error });
    refresh();
  });

  const disconnect = (conn) => run(`disconnect:${conn.id}`, async () => {
    await waldo.functions.invoke('workStatus', { action: 'disconnect', id: conn.id });
    setMessage({ ok: true, text: `${APPS[conn.provider]?.name || 'App'} disconnected, and Waldo's status was taken off.` });
    refresh();
  });

  if (isLoading || !data) return null;
  const available = Object.keys(APPS).filter((p) => data.providers?.[p]);
  // GitHub comes from the same function but has its own card (GitHubLocationCard).
  const connections = (data.connections || []).filter((c) => APPS[c.provider]);
  if (!available.length && !connections.length) return null;

  return (
    <div className="bg-surface rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-2">
        <MessageSquare className="w-5 h-5 text-brand" />
        <h2 className="font-semibold text-gray-900">Work chat status</h2>
      </div>
      <p className="text-sm text-gray-400 mb-5">
        Show your team which city you&rsquo;re in. Waldo sets your status to it, like &ldquo;🇮🇱 Tel Aviv, Israel&rdquo;,
        and changes it when you arrive somewhere new. Everyone in that workspace can see it. Only the city is shared.
      </p>

      {connections.length > 0 && (
        <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg mb-4">
          {connections.map((conn) => {
            const app = APPS[conn.provider] || { name: conn.provider };
            const problem = conn.status !== 'active' && conn.last_sync_error;
            return (
              <li key={conn.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{app.name} · {conn.account_name}</p>
                    <p className="text-xs text-gray-500">
                      {conn.last_synced_status
                        ? <>Showing &ldquo;{shown(conn.last_synced_status)}&rdquo;{conn.last_synced_at && <> · updated {formatDistanceToNow(new Date(conn.last_synced_at), { addSuffix: true })}</>}</>
                        : conn.provider === 'slack'
                          ? 'Waiting: your Slack status has something you typed, so Waldo left it. Clear it, or press Update now.'
                          : 'Not set yet.'}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-gray-500 shrink-0">
                    Keep updated
                    <Switch checked={!!conn.auto_sync} disabled={busy === `settings:${conn.id}`} onCheckedChange={(v) => toggle(conn, v)} />
                  </label>
                </div>
                {problem && (
                  <p className="flex items-start gap-1.5 text-xs text-amber-700">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {conn.last_sync_error}
                  </p>
                )}
                <div className="flex gap-3 text-xs">
                  {conn.status === 'revoked' && (
                    <button type="button" className="text-brand hover:underline" onClick={() => connect(conn.provider)}>Reconnect</button>
                  )}
                  <button type="button" className="text-gray-500 hover:text-gray-700 hover:underline" disabled={!!busy} onClick={() => disconnect(conn)}>
                    {busy === `disconnect:${conn.id}` ? 'Disconnecting…' : 'Disconnect'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        {available.map((p) => (
          <Button key={p} size="sm" variant={connections.some((c) => c.provider === p) ? 'outline' : 'default'} disabled={!!busy} onClick={() => connect(p)} className="gap-1.5">
            {busy === `connect:${p}` && <Loader2 className="w-4 h-4 animate-spin" />}
            {connections.some((c) => c.provider === p) ? `Add another ${APPS[p].name}` : `Connect ${APPS[p].name}`}
          </Button>
        ))}
        {connections.length > 0 && (
          <Button size="sm" variant="outline" disabled={!!busy} onClick={syncNow} className="gap-1.5">
            {busy === 'sync' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Update now
          </Button>
        )}
      </div>

      {message && (
        <p className={`flex items-start gap-1.5 text-sm mt-3 ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
          {message.ok ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
          {message.text}
        </p>
      )}
      {available.length > 0 && connections.length === 0 && (
        <p className="text-xs text-gray-400 mt-3">
          {available.map((p) => `${APPS[p].name}: ${APPS[p].where}`).join('. ')}.
          {available.includes('slack') && ' If you set your own Slack status (like "In a meeting"), Waldo leaves it alone.'}
        </p>
      )}
    </div>
  );
}
