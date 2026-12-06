import { useEffect, useState } from 'react';
import { MapPin, Loader2, MailCheck } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase, waldo } from '@/api/waldoClient';

// Only allow redirects back into this site.
function safeNext() {
  const raw = new URLSearchParams(window.location.search).get('next');
  if (!raw) return '/Location';
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return '/Location';
    if (url.pathname === '/' || url.pathname.toLowerCase() === '/login') return '/Location';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/Location';
  }
}

const MODES = {
  signin: { title: 'Welcome back', submit: 'Sign in' },
  signup: { title: 'Join Waldo', submit: 'Create account' },
  link: { title: 'Sign in by email', submit: 'Send link' },
  forgot: { title: 'Reset your password', submit: 'Send reset link' },
};

const initialMode = () => {
  const m = new URLSearchParams(window.location.search).get('mode');
  return m && MODES[m] ? m : 'signin';
};

export default function Login() {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const next = safeNext();

  useEffect(() => {
    waldo.auth.isAuthenticated().then((isAuth) => {
      if (isAuth) window.location.replace(next);
    });
  }, [next]);

  const callbackUrl = `${window.location.origin}/login?next=${encodeURIComponent(next)}`;

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setSent('');
  };

  const handleGoogle = async () => {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl },
    });
    if (err) setError(err.message);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (err) throw err;
        window.location.replace(next);
      } else if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: callbackUrl, data: { full_name: name.trim() || undefined } },
        });
        if (err) throw err;
        if (data.session) window.location.replace(next);
        else setSent(`We sent a confirmation link to ${cleanEmail}. Open it to finish signing up.`);
      } else if (mode === 'link') {
        const { error: err } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { emailRedirectTo: callbackUrl },
        });
        if (err) throw err;
        setSent(`We sent a sign-in link to ${cleanEmail}.`);
      } else if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) throw err;
        setSent(`If ${cleanEmail} has an account, a password reset link is on its way.`);
      }
    } catch (err) {
      const msg = err?.message || 'Something went wrong';
      setError(msg === 'Invalid login credentials'
        ? 'Wrong email or password. If you used Waldo before the move, use "Forgot password" or "Email me a sign-in link" once.'
        : msg);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout icon={MailCheck} title="Check your email" footer={
        <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signin')}>Back to sign in</button>
      }>
        <p className="text-sm text-muted-foreground text-center">{sent}</p>
      </AuthLayout>
    );
  }

  const needsPassword = mode === 'signin' || mode === 'signup';

  return (
    <AuthLayout
      icon={MapPin}
      title={MODES[mode].title}
      subtitle={{
        signin: 'Sign in to see where everyone is.',
        signup: 'Waldo runs on your Google Calendar. Create your account, then connect your calendar. Takes under a minute.',
        link: "We'll email you a link that signs you straight in.",
        forgot: "Enter your email and we'll send you a reset link.",
      }[mode]}
      footer={mode === 'signin'
        ? <>New to Waldo? <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signup')}>Create an account</button></>
        : mode === 'signup'
          ? <>Already have an account? <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signin')}>Sign in</button></>
          : <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => switchMode('signin')}>Back to sign in</button>}
    >
      {(mode === 'signin' || mode === 'signup') && (
        <>
          <Button type="button" variant="outline" className="w-full h-11 rounded-full" onClick={handleGoogle}>
            <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
            </svg>
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 my-6 text-xs text-muted-foreground">
            <div className="h-px bg-border flex-1" /> or <div className="h-px bg-border flex-1" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" className="h-11" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" className="h-11" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {needsPassword && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === 'signin' && (
                <button type="button" className="text-xs text-muted-foreground underline" onClick={() => switchMode('forgot')}>
                  Forgot password?
                </button>
              )}
            </div>
            <Input
              id="password"
              className="h-11"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'signup' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        )}

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

        <Button type="submit" disabled={busy} className="w-full h-11 rounded-full bg-brand hover:bg-brand-dark text-white">
          {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {MODES[mode].submit}
        </Button>
      </form>

      {mode === 'signup' && (
        <p className="text-xs text-gray-400 text-center mt-5">
          Next, you'll connect Google Calendar. Outlook, Apple and other calendars are coming soon.
        </p>
      )}

      {mode === 'signin' && (
        <button type="button" className="w-full mt-5 text-sm text-gray-600 hover:text-ink underline underline-offset-4" onClick={() => switchMode('link')}>
          Email me a sign-in link instead
        </button>
      )}
    </AuthLayout>
  );
}
