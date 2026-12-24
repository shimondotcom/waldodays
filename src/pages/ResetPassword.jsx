import { useEffect, useState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/api/waldoClient';
import { t } from '@/lib/i18n';

// Landing page for the password reset email: the link signs the user in for
// this one purpose, and here they choose a new password.
export default function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError(err.message);
    else window.location.replace('/Dashboard');
  };

  return (
    <AuthLayout icon={KeyRound} title={t('Choose a new password')}
      footer={<a className="underline" href="/login">{t('Back to sign in')}</a>}>
      {!ready ? (
        <p className="text-sm text-muted-foreground text-center">
          {t('Open this page from the link in your password reset email. Links expire after an hour.')}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">{t('New password')}</Label>
            <Input id="password" className="h-11" type="password" autoComplete="new-password" minLength={8} required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          <Button type="submit" disabled={busy} className="w-full h-11 rounded-full bg-brand hover:bg-brand-dark text-white">
            {busy && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
            {t('Save password')}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
