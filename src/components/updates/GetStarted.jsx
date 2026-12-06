import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Loader2, Mail, UserPlus } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isMaxConnectionsError, isPlanLimitError, maxConnectionsToast, planLimitToast } from '@/lib/billing';
import { cn } from '@/lib/utils';
import InviteButton from '@/components/InviteButton';
import { isNativeApp } from '@/lib/native';
import { syncPhoneContacts } from '@/lib/deviceContacts';

// Shown on Post until someone sends their first update: add your people
// (Google contacts or one at a time), then share a few photos. Adding goes
// through inviteUser, the same path as the Connections page, so each person
// gets the "added you on Waldo" email.
export default function GetStarted({ peopleCount }) {
  const queryClient = useQueryClient();
  const { data: user } = useQuery({ queryKey: ['currentUser'], queryFn: () => waldo.auth.me() });
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const hasPeople = peopleCount > 0;

  const add = useMutation({
    mutationFn: async () => {
      const [firstName, ...rest] = name.trim().split(/\s+/);
      const { data } = await waldo.functions.invoke('inviteUser', {
        email: email.trim().toLowerCase(),
        firstName: firstName || '',
        lastName: rest.join(' '),
        visibility: 'connections',
      });
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      if (data?.unreachable) toast.warning(data.message);
      else toast.success(`Added ${name.trim() || email.trim()}`);
      setName('');
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['myConnections'] });
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
    },
    onError: (err) => {
      if (isPlanLimitError(err)) planLimitToast();
      else if (isMaxConnectionsError(err)) maxConnectionsToast();
      else toast.error(err.message || "Couldn't add them");
    },
  });

  // Google sends people back to Connections, which opens the contact picker.
  // In the iOS/Android app the phone's own contacts are synced instead, and
  // Connections opens the picker the same way.
  const importGoogle = async () => {
    setGoogleLoading(true);
    if (isNativeApp()) {
      try {
        const result = await syncPhoneContacts({ ask: true });
        if (result.denied) {
          toast.error('Waldo needs access to your contacts.', { description: "Turn on Contacts for Waldo in your phone's Settings." });
          return;
        }
        sessionStorage.setItem('waldo_contacts_imported', String(result.imported));
        window.location.href = '/Connections';
      } catch (err) {
        toast.error(err.message || "Couldn't read your contacts. Please try again.");
      } finally {
        setGoogleLoading(false);
      }
      return;
    }
    try {
      const { data } = await waldo.functions.invoke('googleContacts', { action: 'start' });
      window.location.href = data.auth_url;
    } catch (err) {
      setGoogleLoading(false);
      toast.error(err.message || "Couldn't reach Google. Please try again.");
    }
  };

  return (
    <div className="rounded-3xl border border-brand/30 bg-brand/5 p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand">Get started</p>
      <h2 className="mt-1 font-display text-2xl text-ink">Two steps to your first update</h2>

      <ol className="mt-5 space-y-5">
        <li className="flex gap-3">
          <StepMark n={1} done={hasPeople} />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink">Add the people you want to keep up with</p>
            {hasPeople ? (
              <p className="mt-1 text-sm text-gray-600">
                {peopleCount} {peopleCount === 1 ? 'person' : 'people'} added.{' '}
                <button type="button" onClick={() => setShowForm((v) => !v)} className="underline underline-offset-2 hover:text-ink">Add someone</button>
                {' or '}
                <Link to="/Connections" className="underline underline-offset-2 hover:text-ink">see everyone</Link>.
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-gray-600">
                  Friends, family, the people you keep meaning to write to. They don&rsquo;t need an account.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="rounded-full bg-surface" disabled={googleLoading} onClick={importGoogle}>
                    {googleLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                    {isNativeApp() ? 'Pick from your contacts' : 'Pick from Google contacts'}
                  </Button>
                  <Button type="button" variant="outline" className="rounded-full bg-surface" onClick={() => setShowForm((v) => !v)}>
                    <Mail className="w-4 h-4 mr-2" />Add by email
                  </Button>
                  <InviteButton user={user} variant="outline" className="rounded-full bg-surface">Share an invite link</InviteButton>
                </div>
              </>
            )}

            {showForm && (
              <form
                className="mt-3 flex flex-col sm:flex-row gap-2"
                onSubmit={(e) => { e.preventDefault(); if (email.trim()) add.mutate(); }}
              >
                <Input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" autoComplete="name" className="bg-surface sm:w-40" />
                <Input name="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="email" className="bg-surface flex-1" />
                <Button type="submit" disabled={add.isPending || !email.trim()} className="rounded-full bg-ink hover:bg-ink/90 text-paper">
                  {add.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add'}
                </Button>
              </form>
            )}
            {(showForm || !hasPeople) && (
              <p className="mt-2 text-xs text-gray-500">Each person gets a short email saying you added them, with a one-click unsubscribe.</p>
            )}
          </div>
        </li>

        <li className="flex gap-3">
          <StepMark n={2} done={false} />
          <div className="min-w-0 flex-1">
            <p className={cn('font-medium', hasPeople ? 'text-ink' : 'text-gray-500')}>Share a few photos from your week</p>
            <p className="mt-1 text-sm text-gray-600">
              {hasPeople
                ? 'Use the box below: a few photos and a line or two. Everyone you added gets it in their inbox.'
                : 'Once you’ve added someone, a few photos and a line or two is all it takes.'}
            </p>
          </div>
        </li>
      </ol>
    </div>
  );
}

function StepMark({ n, done }) {
  return (
    <span
      className={cn(
        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        done ? 'bg-brand text-white' : 'border border-gray-300 bg-surface text-gray-600',
      )}
    >
      {done ? <Check className="w-3.5 h-3.5" /> : n}
    </span>
  );
}
