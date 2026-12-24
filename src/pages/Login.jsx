import { useEffect, useState } from 'react';
import Turnstile, { Honeypot, TURNSTILE_SITE_KEY } from '@/components/Turnstile';
import { MapPin, Loader2, MailCheck } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase, waldo } from '@/api/waldoClient';
import { isNativeApp, linkOrigin } from '@/lib/native';
import { language, t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

// In the iOS/Android app an email link can't come back into the app, so the
// email's code is typed in instead (supabase.auth.verifyOtp). Google sign-in
// is web-only: Google blocks its sign-in page inside apps.
const NATIVE = isNativeApp();

// Only allow redirects back into this site.
function safeNext() {
  const raw = new URLSearchParams(window.location.search).get('next');
  if (!raw) return '/Dashboard';
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return '/Dashboard';
    if (url.pathname === '/' || url.pathname.toLowerCase() === '/login') return '/Dashboard';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/Dashboard';
  }
}

const MODES = {
  signin: { title: t('Welcome back'), submit: t('Sign in') },
  signup: { title: t('Join Waldo'), submit: NATIVE ? t('Email me a sign-up code') : t('Email me a sign-up link') },
  link: { title: t('Sign in by email'), submit: NATIVE ? t('Send code') : t('Send link') },
  forgot: { title: t('Reset your password'), submit: t('Send reset link') },
};

const initialMode = () => {
  const m = new URLSearchParams(window.location.search).get('mode');
  return m && MODES[m] ? m : 'signin';
};

export default function Login() {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [withCalendar, setWithCalendar] = useState(false);
  const [captcha, setCaptcha] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);
  const [website, setWebsite] = useState(''); // honeypot
  // App only: the address the code went to, where to go after, and the typed code.
  const [codeSent, setCodeSent] = useState(null); // { email, landing }
  const [code, setCode] = useState('');
  const next = safeNext();

  useEffect(() => {
    waldo.auth.isAuthenticated().then((isAuth) => {
      if (isAuth) window.location.replace(next);
    });
  }, [next]);

  const callbackUrl = `${linkOrigin()}/login?next=${encodeURIComponent(next)}`;

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setSent('');
    setCodeSent(null);
    setCode('');
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error: err } = await supabase.auth.verifyOtp({ email: codeSent.email, token: code.replace(/\s/g, ''), type: 'email' });
      if (err) throw err;
      window.location.replace(codeSent.landing);
    } catch (err) {
      setError(/expired|invalid/i.test(err?.message || '')
        ? t('That code is wrong or has expired. Check the latest email, or go back and send a new one.')
        : err?.message || t('Something went wrong'));
    } finally {
      setBusy(false);
    }
  };

  // Signing up or in with Google (googleCalendarConnect 'signin_start',
  // finished in GoogleCallback.jsx). Signing up can connect Google Calendar in
  // the same step; otherwise it can be connected later from the journal.
  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      sessionStorage.setItem('waldo_next', next);
      const { data } = await waldo.functions.invoke('googleCalendarConnect', {
        action: 'signin_start',
        calendar: mode === 'signup' && withCalendar,
      });
      window.location.assign(data.auth_url);
    } catch (err) {
      setError(err.message || t('Something went wrong'));
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (TURNSTILE_SITE_KEY && !captcha) {
      setError(t('One moment: we\'re checking you\'re not a bot. Try again in a second.'));
      return;
    }
    setBusy(true);
    setError('');
    // Bots fill the hidden field: look like it worked and send nothing.
    if (website) {
      setSent(t('We sent you a link. Open it to continue.'));
      setBusy(false);
      return;
    }
    // Every Supabase Auth call below needs this once the captcha is on in Supabase.
    const captchaToken = captcha || undefined;
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === 'signup') {
        // No password: the link both confirms the address and signs them in.
        // The Waldo profile is made once the address is confirmed
        // (waldo_link_auth_user). An address that already has an account just
        // gets a sign-in link.
        const landing = next;
        const { error: err } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: `${linkOrigin()}/login?next=${encodeURIComponent(landing)}`,
            shouldCreateUser: true,
            captchaToken,
            // The language is for the sign-in emails (scripts/auth-emails.mjs).
            data: { language: language().code, ...(name.trim() && { full_name: name.trim().slice(0, 80) }) },
          },
        });
        if (err) throw err;
        if (NATIVE) setCodeSent({ email: cleanEmail, landing });
        setSent(NATIVE
          ? t('We sent a code to {cleanEmail}. Enter it below to finish signing up. It expires in an hour.', { cleanEmail })
          : t('We sent a link to {cleanEmail}. Open it to finish signing up. It works once and expires in an hour.', { cleanEmail }));
      } else if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password, options: { captchaToken } });
        if (err) throw err;
        window.location.replace(next);
      } else if (mode === 'link') {
        const { error: err } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          // New accounts are made with Google, so an email link only signs in
          // to an existing account.
          options: { emailRedirectTo: callbackUrl, shouldCreateUser: false, captchaToken },
        });
        if (err && !/signups not allowed|not found/i.test(err.message)) throw err;
        if (NATIVE) setCodeSent({ email: cleanEmail, landing: next });
        setSent(NATIVE
          ? t('If {cleanEmail} has a Waldo account, a sign-in code is on its way. Enter it below. New here? Create an account instead.', { cleanEmail })
          : t('If {cleanEmail} has a Waldo account, a sign-in link is on its way. New here? Create an account instead.', { cleanEmail }));
      } else if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${linkOrigin()}/reset-password`,
          captchaToken,
        });
        if (err) throw err;
        setSent(t('If {cleanEmail} has an account, a password reset link is on its way.', { cleanEmail }));
      }
    } catch (err) {
      const msg = err?.message || t('Something went wrong');
      setError(msg === 'Invalid login credentials'
        ? t('Wrong email or password. If you used Waldo before the move, use "Forgot password" or "Email me a sign-in link" once.')
        : msg);
      setCaptchaReset((n) => n + 1); // tokens are single-use
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout icon={MailCheck} title={t('Check your email')} footer={
        <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signin')}>{t('Back to sign in')}</button>
      }>
        <p className="text-sm text-muted-foreground text-center">{sent}</p>
        {codeSent && (
          <form onSubmit={verifyCode} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">{t('Code from the email')}</Label>
              <Input
                id="code"
                className="h-12 text-center text-lg tracking-[0.3em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <Button type="submit" disabled={busy || code.replace(/\s/g, '').length < 6} className="w-full h-11 rounded-full bg-brand hover:bg-brand-dark text-white">
              {busy && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
              {t('Continue')}
            </Button>
          </form>
        )}
      </AuthLayout>
    );
  }

  const needsPassword = mode === 'signin';

  return (
    <AuthLayout
      icon={MapPin}
      title={MODES[mode].title}
      subtitle={{
        signin: t('Sign in to see where everyone is.'),
        signup: NATIVE
          ? t('Share your week with everyone you know.')
          : t('Share your week with everyone you know. Sign up with Google or just your email.'),
        link: NATIVE ? t('We\'ll email you a code to sign in with.') : t('We\'ll email you a link that signs you straight in.'),
        forgot: t('Enter your email and we\'ll send you a reset link.'),
      }[mode]}
      footer={mode === 'signin'
        ? <>{tx('New to Waldo? <0>Create an account</0>', null, [<button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signup')} />])}</>
        : mode === 'signup'
          ? <>{tx('Already have an account? <0>Sign in</0>', null, [<button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signin')} />])}</>
          : <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signin')}>{t('Back to sign in')}</button>}
    >
      {(mode === 'signin' || mode === 'signup') && !NATIVE && (
        <>
          {mode === 'signup' && (
            <label className="flex items-start gap-3 mb-5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
              <Checkbox checked={withCalendar} onCheckedChange={(v) => setWithCalendar(v === true)} className="mt-0.5" />
              <span>
                <span className="block text-sm font-medium text-ink">{t('Also find my trips in Google Calendar')}</span>
                <span className="block text-xs text-gray-500 mt-0.5 leading-relaxed">
                  {t('Optional. When you land somewhere new, the people you choose get a short email. Waldo only reads your calendar, and shares just the city and dates. You can connect it later instead.')}
                </span>
              </span>
            </label>
          )}
          <Button
            type="button"
            variant={mode === 'signup' ? 'default' : 'outline'}
            disabled={busy}
            className={mode === 'signup' ? 'w-full h-11 rounded-full bg-ink hover:bg-ink/90 text-paper' : 'w-full h-11 rounded-full'}
            onClick={handleGoogle}
          >
            <svg className="w-4 h-4 me-2" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
            </svg>
            {mode === 'signup' ? t('Sign up with Google') : t('Continue with Google')}
          </Button>
          {(mode === 'signin' || mode === 'signup') && (
            <div className="flex items-center gap-3 my-6 text-xs text-muted-foreground">
              <div className="h-px bg-border flex-1" />{' '}{t('or')}{' '}<div className="h-px bg-border flex-1" />
            </div>
          )}
        </>
      )}

      <form onSubmit={handleSubmit} className="relative space-y-4">
        <Honeypot value={website} onChange={setWebsite} />
        {mode === 'signup' && (
          <div className="space-y-2">
            <Label htmlFor="name">{t('Your name')}</Label>
            <Input id="name" className="h-11" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('How friends know you')} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">{t('Email')}</Label>
          <Input id="email" className="h-11" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {needsPassword && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">{t('Password')}</Label>
              {mode === 'signin' && (
                <button type="button" className="text-xs text-muted-foreground underline" onClick={() => switchMode('forgot')}>
                  {t('Forgot password?')}
                </button>
              )}
            </div>
            <Input
              id="password"
              className="h-11"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        )}

        <Turnstile onToken={setCaptcha} resetKey={`${mode}-${captchaReset}`} />
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

        <Button type="submit" disabled={busy} className="w-full h-11 rounded-full bg-brand hover:bg-brand-dark text-white">
          {busy && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
          {MODES[mode].submit}
        </Button>
      </form>

      {mode === 'signup' && !NATIVE && (
        <p className="text-xs text-gray-500 text-center mt-5 leading-relaxed">
          {withCalendar
            ? t('Google asks for your name, email address and read-only access to your calendar. Signing up with email instead? You can connect your calendar later.')
            : t('With Google, Google shares only your name, email address and profile picture.')}
        </p>
      )}

      {mode === 'signin' && (
        <button type="button" className="w-full mt-5 text-sm text-gray-600 hover:text-ink underline underline-offset-4" onClick={() => switchMode('link')}>
          {NATIVE ? t('Email me a sign-in code instead') : t('Email me a sign-in link instead')}
        </button>
      )}
    </AuthLayout>
  );
}
