import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { supabase, waldo } from '@/api/waldoClient';
import { describeSync } from '@/components/location/GoogleCalendarCard';
import { APP_SIGNIN_KEY, APP_SIGNIN_RETURN, CALENDAR_NEXT_KEY } from '@/lib/googleConnect';

// Google sends people back here (see googleCalendarConnect):
//  - signing up / in with Google: the server finds or creates the account,
//    connects the calendar if access to it was given, and returns a one-time
//    token we sign in with;
//  - connecting a calendar to the signed-in account (then the first sync runs).

// Where to go after signing in with Google (set by Login.jsx); same-site only.
// New accounts start on Post, unless they were headed somewhere in particular.
function nextAfterSignIn(isNew) {
  const raw = sessionStorage.getItem('waldo_next');
  sessionStorage.removeItem('waldo_next');
  const next = raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/Location';
  // A new account has nothing to set up on Profile or the journal yet.
  return isNew && ['/Location', '/Profile'].includes(next) ? '/Updates' : next;
}

// Where to go after connecting a calendar: back where it was started
// (Updates' Get started card, or the journal). Same-site only.
function nextAfterCalendar() {
  const raw = sessionStorage.getItem(CALENDAR_NEXT_KEY);
  sessionStorage.removeItem(CALENDAR_NEXT_KEY);
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/Location';
}
export default function GoogleCallback() {
  const [calendarNext] = useState(nextAfterCalendar);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [isSignIn, setIsSignIn] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [isContacts, setIsContacts] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // the code works once; don't send it twice
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const signIn = !!state && state.includes('.s.');
    const contactsImport = !!state && state.endsWith('.c');
    setIsSignIn(signIn);
    setIsContacts(contactsImport);
    if (params.get('error') || !code || !state) {
      setStatus('error');
      setMessage(params.get('error') === 'access_denied'
        ? "You didn't give Waldo access, so nothing was connected."
        : 'Google didn\'t finish connecting. Please try again.');
      return;
    }
    // Keep the code out of the browser history.
    window.history.replaceState(null, '', window.location.pathname);

    const describe = (data) => (data.sync_error
      ? "Your calendar is connected. The first check didn't finish; Waldo will try again shortly."
      : describeSync(data.summary));

    if (contactsImport) {
      waldo.functions.invoke('googleContacts', { action: 'finish', code, state })
        .then(({ data }) => {
          // Saved on the server; Connections opens Add from contacts with this count.
          sessionStorage.setItem('waldo_contacts_imported', String(data.imported ?? data.contacts?.length ?? 0));
          window.location.replace('/Connections');
        })
        .catch((err) => {
          setStatus('error');
          setMessage(err.status === 401 ? 'Please sign in to Waldo, then try the import again.' : err.message);
        });
      return;
    }

    // Started by the iPhone app (GoogleAppSignIn): the app finishes the
    // sign-in itself, so pass the one-time code back to it untouched.
    const fromApp = signIn && sessionStorage.getItem(APP_SIGNIN_KEY) === '1';
    sessionStorage.removeItem(APP_SIGNIN_KEY);
    if (fromApp) {
      const back = new URLSearchParams({ code, state });
      window.location.replace(`${APP_SIGNIN_RETURN}?${back}`);
      return;
    }

    if (signIn) {
      waldo.functions.invoke('googleCalendarConnect', { action: 'signin_finish', code, state })
        .then(async ({ data }) => {
          const { error } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: data.token_hash });
          if (error) throw error;
          setIsNew(!!data.is_new);
          setStatus('success');
          setMessage(data.calendar_connected ? describe(data) : '');
          setTimeout(() => window.location.replace(nextAfterSignIn(!!data.is_new)), data.calendar_connected ? 2500 : 800);
        })
        .catch((err) => {
          setStatus('error');
          setMessage(err.message || 'Something went wrong. Please try again.');
        });
      return;
    }

    waldo.functions.invoke('googleCalendarConnect', { action: 'finish', code, state })
      .then(({ data }) => {
        setStatus('success');
        setMessage(describe(data));
        setTimeout(() => window.location.replace(calendarNext), 3500);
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
            <p className="text-gray-600">
              {isContacts ? 'Importing your Google contacts…' : isSignIn ? 'Signing you in…' : 'Connecting your calendar and looking for trips…'}
            </p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle className="w-8 h-8 text-green-500 mx-auto" />
            <p className="font-semibold text-gray-900">
              {isSignIn ? (isNew ? 'Welcome to Waldo' : 'Welcome back') : 'Google Calendar connected'}
            </p>
            {message && <p className="text-sm text-gray-500">{message}</p>}
            {!isSignIn && <p className="text-xs text-gray-400">You can change how trips are shared any time in Settings.</p>}
            <p className="text-xs text-gray-400">{isSignIn ? 'Taking you in…' : calendarNext === '/Location' ? 'Taking you to your journal…' : 'Taking you back…'}</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="font-semibold text-gray-900">{isContacts ? "Couldn't import contacts" : isSignIn ? "Couldn't sign you in" : 'Calendar not connected'}</p>
            <p className="text-sm text-gray-500">{message}</p>
            <Link to={isContacts ? '/Connections' : isSignIn ? '/login?mode=signup' : calendarNext} className="inline-block text-sm text-brand hover:underline">Try again</Link>
          </>
        )}
      </div>
    </div>
  );
}
