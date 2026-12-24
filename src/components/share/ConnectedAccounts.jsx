import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle, Github, Loader2, MessageSquare, RefreshCw, Slack } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { XLogo } from '@/components/marketing/illustrations';
import { canUse } from '@/lib/billing';
import { isNativeApp, SITE_URL } from '@/lib/native';
import { CARD, CardHeading } from './parts';
import { t, timeAgo } from '@/lib/i18n';

// The accounts Waldo keeps set to the city you're in, one row each. An app is
// hidden until it's set up on the server.
// Server side: Slack, Roam and GitHub are functions/workStatus (this page) and
// functions/syncWorkStatus (on trip changes and hourly); X is functions/twitter*
// and part of Waldo Plus.
const STATUS_QUERY = ['workStatus'];
const X_QUERY = ['xConnection'];

const NO_TRIP = t('Add a trip first: Waldo shows the city you\'re in today, or the last one you were in.');

const STATUS_APPS = {
  slack: {
    name: 'Slack',
    icon: Slack,
    about: t('Your status, seen by everyone in that workspace. If you typed your own, Waldo leaves it alone.'),
    waiting: t('Waiting: your Slack status has something you typed, so Waldo left it. Clear it, or press Update now.'),
    synced: () => t('Your Slack status is up to date.'),
    disconnected: t('Slack disconnected, and Waldo\'s status was taken off.'),
    addAnother: t('Add another workspace'),
  },
  roam: {
    name: 'Roam',
    icon: MessageSquare,
    about: t('The bubble on your Roam seat, seen by everyone there.'),
    synced: () => t('Your Roam status is up to date.'),
    disconnected: t('Roam disconnected, and Waldo\'s status was taken off.'),
    addAnother: t('Add another Roam'),
  },
  github: {
    name: 'GitHub',
    icon: Github,
    about: t('Replaces the location on your public profile. Waldo can\'t see your code.'),
    synced: (r) => t('Your GitHub location is now “{text}”.', { text: r.text }),
    disconnected: t('GitHub disconnected. Your profile keeps the last city until you change it there.'),
  },
};

/** Which accounts to list; `any` is false on a server with none set up. */
export function useConnectedAccounts(enabled) {
  const status = useQuery({
    queryKey: STATUS_QUERY,
    queryFn: async () => (await waldo.functions.invoke('workStatus', { action: 'status' })).data,
    staleTime: 30_000,
    enabled,
  });
  const x = useQuery({
    queryKey: X_QUERY,
    queryFn: async () => (await waldo.functions.invoke('twitterGetConnection', {})).data,
    staleTime: 30_000,
    enabled,
  });

  const statusApp = (provider) => {
    const connections = (status.data?.connections || []).filter((c) => c.provider === provider);
    const available = !!status.data?.providers?.[provider];
    return available || connections.length ? { provider, connections, available } : null;
  };
  const slack = statusApp('slack');
  const roam = statusApp('roam');
  const github = statusApp('github');
  const xConn = x.data?.available || x.data?.connected ? x.data : null;

  return { isLoading: status.isLoading || x.isLoading, any: !!(slack || roam || github || xConn), slack, roam, github, x: xConn };
}

export default function ConnectedAccounts({ user, accounts }) {
  return (
    <section className={`${CARD} min-w-0`}>
      <div className="p-5 sm:p-6 sm:pb-5">
        <CardHeading icon={RefreshCw} title={t('Your other profiles')}>
          {t('Connect an account and Waldo keeps your city up to date there, like “Tel Aviv, Israel”. Only the city and country are shared.')}
        </CardHeading>
      </div>
      <ul className="divide-y divide-gray-100 border-t border-gray-100">
        {accounts.isLoading ? [0, 1, 2].map((i) => (
          <li key={i} className="flex items-center gap-3 px-5 py-4 sm:px-6" aria-hidden="true">
            <span className="h-9 w-9 shrink-0 rounded-lg bg-gray-100" />
            <span className="h-4 w-40 rounded bg-gray-100" />
          </li>
        )) : (
          <>
            {accounts.slack && <StatusApp {...accounts.slack} />}
            {accounts.x && <XAccount conn={accounts.x} user={user} />}
            {accounts.roam && <StatusApp {...accounts.roam} />}
            {accounts.github && <StatusApp {...accounts.github} />}
          </>
        )}
      </ul>
    </section>
  );
}

// Runs one action at a time for an app, and keeps the message to show under it.
function useActions(queryKey) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const run = async (name, fn) => {
    setBusy(name);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ ok: false, text: err.message || t('Something went wrong.') });
    } finally {
      setBusy(null);
      queryClient.invalidateQueries({ queryKey });
    }
  };
  return { busy, message, setMessage, run };
}

// Sign-in pages don't work well inside the app: connect on the website.
function connectOnWebsite(name, setMessage) {
  window.open(`${SITE_URL}/Share`, '_blank');
  setMessage({ ok: true, text: t('Connect {name} on waldodays.com in Safari (sign in there if asked), then come back.', { name }) });
}

// Slack, Roam or GitHub: a row per connection, or one row to connect it.
function StatusApp({ provider, connections, available }) {
  const app = STATUS_APPS[provider];
  const { busy, message, setMessage, run } = useActions(STATUS_QUERY);
  const invoke = async (body) => (await waldo.functions.invoke('workStatus', body)).data;

  const connect = () => run('connect', async () => {
    if (isNativeApp()) return connectOnWebsite(app.name, setMessage);
    window.location.assign((await invoke({ action: 'start', provider })).auth_url);
  });

  const syncNow = () => run('sync', async () => {
    const results = (await invoke({ action: 'sync', providers: [provider] })).results || [];
    const failed = results.find((r) => r.status === 'error');
    if (failed) setMessage({ ok: false, text: failed.error });
    else if (results.some((r) => r.status === 'no_location')) setMessage({ ok: false, text: NO_TRIP });
    else if (!results.length) setMessage({ ok: false, text: t('{name} isn\'t connected.', { name: app.name }) });
    else setMessage({ ok: true, text: app.synced(results[0]) });
  });

  const toggle = (id, value) => run('toggle', async () => {
    const res = await invoke({ action: 'settings', id, auto_sync: value });
    if (res.sync_error) setMessage({ ok: false, text: res.sync_error });
  });

  const disconnect = (id) => run(`disconnect:${id}`, async () => {
    await invoke({ action: 'disconnect', id });
    setMessage({ ok: true, text: app.disconnected });
  });

  if (!connections.length) {
    return (
      <AccountRow icon={app.icon} name={app.name} detail={app.about} message={message}
        control={<ConnectButton name={app.name} busy={busy} onClick={connect} />} />
    );
  }

  return connections.map((conn, i) => {
    const last = i === connections.length - 1;
    return (
      <AccountRow
        key={conn.id}
        icon={app.icon}
        name={app.name}
        account={provider === 'github' ? `@${conn.account_name}` : conn.account_name}
        detail={<Showing text={conn.last_synced_status} at={conn.last_synced_at} empty={app.waiting} />}
        problem={conn.status !== 'active' && conn.last_sync_error}
        message={last && message}
        control={<KeepUpdated name={app.name} checked={!!conn.auto_sync} disabled={!!busy} onChange={(v) => toggle(conn.id, v)} />}
        actions={[
          conn.status === 'revoked' && { label: t('Reconnect'), onClick: connect, primary: true },
          last && { label: connections.length > 1 ? t('Update all now') : t('Update now'), busy: busy === 'sync' && t('Updating…'), onClick: syncNow },
          { label: t('Disconnect'), busy: busy === `disconnect:${conn.id}` && t('Disconnecting…'), onClick: () => disconnect(conn.id) },
          last && available && app.addAnother && { label: app.addAnother, onClick: connect },
        ]}
        disabled={!!busy}
      />
    );
  });
}

function XAccount({ conn, user }) {
  const { busy, message, setMessage, run } = useActions(X_QUERY);
  const allowed = canUse(user, 'x_sync');
  const plusLink = <Link to="/pricing" className="font-medium text-brand hover:underline">{t('See Waldo Plus')}</Link>;

  const connect = () => run('connect', async () => {
    if (isNativeApp()) return connectOnWebsite('X', setMessage);
    const { data } = await waldo.functions.invoke('twitterOAuthStart', {});
    window.location.assign(data.auth_url);
  });

  const syncNow = () => run('sync', async () => {
    const { data } = await waldo.functions.invoke('twitterSyncLocation', {});
    setMessage({ ok: true, text: t('Your X location is now “{location}”.', { location: data.location }) });
  });

  const toggle = (value) => run('toggle', async () => {
    const { data } = await waldo.functions.invoke('twitterToggleAutoSync', { auto_sync: value });
    if (data.sync_error) setMessage({ ok: false, text: data.sync_error });
  });

  const disconnect = () => run('disconnect', async () => {
    await waldo.functions.invoke('twitterDisconnect', {});
    setMessage({ ok: true, text: t('X disconnected. Your profile keeps the last city until you change it there.') });
  });

  if (!conn.connected) {
    return (
      <AccountRow icon={XLogo} name="X" message={message}
        detail={<>{t('Replaces the location on your public profile.')}{!allowed && <> {t('Part of Waldo Plus.')} {plusLink}</>}</>}
        control={allowed && <ConnectButton name="X" busy={busy} onClick={connect} />} />
    );
  }

  return (
    <AccountRow
      icon={XLogo}
      name="X"
      account={`@${conn.twitter_username}`}
      detail={allowed
        ? <Showing text={conn.last_synced_location} at={conn.last_synced_at} />
        : <>{t('Updates are paused: this is part of Waldo Plus.')} {plusLink}</>}
      problem={allowed && conn.last_sync_error}
      message={message}
      control={allowed && <KeepUpdated name="X" checked={!!conn.auto_sync} disabled={!!busy} onChange={toggle} />}
      actions={[
        allowed && { label: t('Update now'), busy: busy === 'sync' && t('Updating…'), onClick: syncNow },
        { label: t('Disconnect'), busy: busy === 'disconnect' && t('Disconnecting…'), onClick: disconnect },
      ]}
      disabled={!!busy}
    />
  );
}

// The Slack status is stored as ":flag-il: Tel Aviv, Israel"; show the text.
const shown = (s) => (s || '').replace(/^:[^:\s]+:\s*/, '');

function Showing({ text, at, empty = t('Not set yet.') }) {
  if (!text) return empty;
  return <>{t('Showing “{text}”', { text: shown(text) })}{at && ` · ${t('updated {ago}', { ago: timeAgo(at) })}`}</>;
}

function ConnectButton({ name, busy, onClick }) {
  return (
    <Button size="sm" variant="outline" disabled={!!busy} onClick={onClick} aria-label={t('Connect {name}', { name })} className="gap-1.5">
      {busy === 'connect' && <Loader2 className="w-4 h-4 animate-spin" />}{' '}{t('Connect')}
    </Button>
  );
}

function KeepUpdated({ name, checked, disabled, onChange }) {
  return <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={t('Keep {name} updated', { name })} title={t('Keep updated')} />;
}

function AccountRow({ icon: Icon, name, account, detail, problem, message, control, actions = [], disabled }) {
  return (
    <li className="px-5 py-4 sm:px-6">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-ink">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">
            {name}{account && <span className="font-normal text-gray-500"> · {account}</span>}
          </p>
          <p className="mt-0.5 text-sm text-gray-500">{detail}</p>
          {problem && <Note ok={false}>{problem}</Note>}
          {actions.some(Boolean) && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
              {actions.filter(Boolean).map((a) => (
                <button key={a.label} type="button" disabled={disabled} onClick={a.onClick}
                  className={a.primary ? 'font-medium text-brand hover:underline' : 'text-gray-500 hover:text-ink hover:underline'}>
                  {a.busy || a.label}
                </button>
              ))}
            </div>
          )}
          {message && <Note ok={message.ok}>{message.text}</Note>}
        </div>
        {control && <div className="shrink-0 pt-0.5">{control}</div>}
      </div>
    </li>
  );
}

function Note({ ok, children }) {
  const Icon = ok ? CheckCircle : AlertTriangle;
  return (
    <p className={`mt-2 flex items-start gap-1.5 text-sm ${ok ? 'text-green-700' : 'text-red-600'}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" /> <span>{children}</span>
    </p>
  );
}
