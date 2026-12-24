import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { t } from '@/lib/i18n';

// X sends people back here after "Connect X" on the Share page
// (see functions/twitterOAuthStart and twitterOAuthCallback).
export default function TwitterCallback() {
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // the code works once; don't send it twice
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (!code || !state) {
      setStatus('error');
      setMessage(params.get('error') === 'access_denied'
        ? t('You didn\'t give Waldo access, so X wasn\'t connected.')
        : t('X didn\'t finish connecting. Please try again.'));
      return;
    }
    // Keep the code out of the browser history.
    window.history.replaceState(null, '', window.location.pathname);

    waldo.functions.invoke('twitterOAuthCallback', { code, state })
      .then(({ data }) => {
        setStatus('success');
        setMessage(data.sync_error
          ? t('Connected as @{twitter_username}. Setting your location didn\'t work yet ({sync_error}).', { twitter_username: data.twitter_username, sync_error: data.sync_error })
          : data.synced?.status === 'synced' ? t('@{twitter_username} now shows “{location}”.', { twitter_username: data.twitter_username, location: data.synced.location })
          : data.synced?.status === 'no_location' ? t('Add a trip and Waldo will show that city.')
          : t('Connected as @{twitter_username}.', { twitter_username: data.twitter_username }));
        setTimeout(() => window.location.replace('/Share'), data.sync_error ? 8000 : 3500);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || t('Something went wrong.'));
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-surface rounded-xl border border-gray-200 p-8 max-w-sm w-full text-center space-y-4">
        {status === 'loading' && (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-brand mx-auto" />
            <p className="text-gray-600">{t('Connecting X…')}</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle className="w-8 h-8 text-green-500 mx-auto" />
            <p className="font-semibold text-gray-900">{t('X connected')}</p>
            <p className="text-sm text-gray-500">{message}</p>
            <p className="text-xs text-gray-400">{t('Taking you back…')}</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="font-semibold text-gray-900">{t('X not connected')}</p>
            <p className="text-sm text-gray-500">{message}</p>
            <Link to="/Share" className="inline-block text-sm text-brand hover:underline">{t('Try again')}</Link>
          </>
        )}
      </div>
    </div>
  );
}
