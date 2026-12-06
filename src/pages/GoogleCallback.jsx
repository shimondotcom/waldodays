import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { describeSync } from '@/components/location/GoogleCalendarCard';

// Google sends people back here after they allow Waldo to read their calendar.
// We finish the connection as the signed-in user, run the first sync, then go
// back to the journal.
export default function GoogleCallback() {
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // the code works once; don't send it twice
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (params.get('error') || !code || !state) {
      setStatus('error');
      setMessage(params.get('error') === 'access_denied'
        ? "You didn't give Waldo access, so nothing was connected."
        : 'Google didn\'t finish connecting. Please try again.');
      return;
    }
    // Keep the code out of the browser history.
    window.history.replaceState(null, '', window.location.pathname);

    waldo.functions.invoke('googleCalendarConnect', { action: 'finish', code, state })
      .then(({ data }) => {
        setStatus('success');
        setMessage(data.sync_error
          ? "Connected. The first check didn't finish; Waldo will try again shortly."
          : describeSync(data.summary));
        setTimeout(() => window.location.replace('/Location'), 3500);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.status === 401 ? 'Please sign in to Waldo, then connect your calendar again.' : err.message);
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-surface rounded-xl border border-gray-200 p-8 max-w-sm w-full text-center space-y-4">
        {status === 'loading' && (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-brand mx-auto" />
            <p className="text-gray-600">Connecting your calendar and looking for trips…</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle className="w-8 h-8 text-green-500 mx-auto" />
            <p className="font-semibold text-gray-900">Google Calendar connected</p>
            <p className="text-sm text-gray-500">{message}</p>
            <p className="text-xs text-gray-400">You can change how trips are shared, or disconnect, any time in Settings.</p>
            <p className="text-xs text-gray-400">Taking you to your journal…</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="font-semibold text-gray-900">Calendar not connected</p>
            <p className="text-sm text-gray-500">{message}</p>
            <Link to="/Location" className="inline-block text-sm text-brand hover:underline">Back to your journal</Link>
          </>
        )}
      </div>
    </div>
  );
}
