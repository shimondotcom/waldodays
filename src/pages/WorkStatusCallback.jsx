import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { waldo } from '@/api/waldoClient';

// Slack, Roam and GitHub send people back here after "Connect" on the Share
// page (see functions/workStatus). The state ends in ".slack", ".roam" or ".github".
const NAMES = { slack: 'Slack', roam: 'Roam', github: 'GitHub' };

export default function WorkStatusCallback() {
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [app, setApp] = useState('the app');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // the code works once; don't send it twice
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const name = NAMES[(state || '').split('.').pop()] || 'the app';
    setApp(name);
    if (params.get('error') || !code || !state) {
      setStatus('error');
      setMessage(params.get('error') === 'access_denied'
        ? `You didn't give Waldo access, so ${name} wasn't connected.`
        : `${name} didn't finish connecting. Please try again.`);
      return;
    }
    // Keep the code out of the browser history.
    window.history.replaceState(null, '', window.location.pathname);

    waldo.functions.invoke('workStatus', { action: 'finish', code, state })
      .then(({ data }) => {
        const r = data.synced;
        const what = data.provider === 'github' ? 'GitHub location' : 'status';
        setStatus('success');
        setMessage(data.sync_error
          ? `Connected. Setting your ${what} didn't work yet (${data.sync_error}); Waldo will try again within the hour.`
          : r?.status === 'synced' ? `Your ${what} now says "${r.text}".`
          : r?.status === 'kept_theirs' ? 'Your Slack status has something you typed, so Waldo left it. Once you clear it, Waldo takes over.'
          : r?.status === 'no_location' ? 'Add a trip and Waldo will show that city.'
          : 'Connected.');
        setTimeout(() => window.location.replace('/Share'), 3500);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.status === 401 ? `Please sign in to Waldo, then connect ${name} again.` : err.message);
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-surface rounded-xl border border-gray-200 p-8 max-w-sm w-full text-center space-y-4">
        {status === 'loading' && (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-brand mx-auto" />
            <p className="text-gray-600">Connecting {app}…</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle className="w-8 h-8 text-green-500 mx-auto" />
            <p className="font-semibold text-gray-900">{app} connected</p>
            {message && <p className="text-sm text-gray-500">{message}</p>}
            <p className="text-xs text-gray-400">Taking you back…</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="font-semibold text-gray-900">{app} not connected</p>
            <p className="text-sm text-gray-500">{message}</p>
            <Link to="/Share" className="inline-block text-sm text-brand hover:underline">Try again</Link>
          </>
        )}
      </div>
    </div>
  );
}
