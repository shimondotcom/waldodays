import { useEffect, useRef, useState } from 'react';
import { Loader2, XCircle } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { APP_SIGNIN_KEY } from '@/lib/googleConnect';
import { t } from '@/lib/i18n';

// Google sign-in for the Waldo iPhone app (mobile/).
// Google blocks its sign-in page inside apps, so the app opens this page in
// iOS's sign-in sheet (ASWebAuthenticationSession). We start the usual
// Google sign-in and remember, for this browser tab only, that it came from
// the app; GoogleCallback.jsx then hands the code back to the app
// (waldo://auth/google) instead of signing in the browser. Signing in on the
// website never comes through here, so it works exactly as before.
export default function GoogleAppSignIn() {
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    sessionStorage.setItem(APP_SIGNIN_KEY, '1');
    waldo.functions.invoke('googleCalendarConnect', { action: 'signin_start', calendar: false })
      .then(({ data }) => window.location.replace(data.auth_url))
      .catch((err) => {
        sessionStorage.removeItem(APP_SIGNIN_KEY);
        setError(err.message || t('Something went wrong. Please try again.'));
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-surface rounded-xl border border-gray-200 p-8 max-w-sm w-full text-center space-y-4">
        {error ? (
          <>
            <XCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="font-semibold text-gray-900">{t('Couldn\'t start Google sign-in')}</p>
            <p className="text-sm text-gray-500">{error}</p>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-brand mx-auto" />
            <p className="text-gray-600">{t('Opening Google…')}</p>
          </>
        )}
      </div>
    </div>
  );
}
