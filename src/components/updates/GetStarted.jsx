import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarDays, Check, Loader2, Mail, Plus, UserPlus } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isMaxConnectionsError, isPlanLimitError, maxConnectionsToast, planLimitToast } from '@/lib/billing';
import { cn } from '@/lib/utils';
import { isNativeApp } from '@/lib/native';
import { connectGoogleCalendar, pickContacts } from '@/lib/googleConnect';
import { CONTACT_EMAILS_ENABLED } from '../../../supabase/functions/_shared/plans.js';
import { t, tn } from '@/lib/i18n';
import { rich, tx } from '@/lib/i18nRich';

// Shown on Updates until someone sends their first update: connect Google
// Calendar (if they didn't tick it at sign-up; shown done if they did), add
// your people (Google contacts or one at a time), then share a few photos.
// Adding goes through inviteUser, the same path as the Connections page, so
// each person gets the "added you on Waldo" email. The first-run tour
// (Updates.jsx) points at the data-tour steps here.
//
// calendar: googleCalendar 'status' ({ connected, available }) or undefined.
export default function GetStarted({ peopleCount, calendar, onCompose, onTour }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarNote, setCalendarNote] = useState('');
  const hasPeople = peopleCount > 0;
  const showCalendar = !!calendar && (calendar.connected || calendar.available);
  const calendarDone = !!calendar?.connected && calendar.status !== 'revoked';
  const stepCount = showCalendar ? 3 : 2;
  const n = (step) => (showCalendar ? step + 1 : step);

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
      else toast.success(t('Added {name}', { name: name.trim() || email.trim() }));
      setName('');
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['myConnections'] });
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
    },
    onError: (err) => {
      if (isPlanLimitError(err)) planLimitToast();
      else if (isMaxConnectionsError(err)) maxConnectionsToast(err);
      else toast.error(err.message || t('Couldn\'t add them'));
    },
  });

  // Google sends people back to Connections, which opens the contact picker.
  // In the iOS/Android app the phone's own contacts are synced instead.
  const importGoogle = async () => {
    setGoogleLoading(true);
    try {
      const result = await pickContacts();
      if (result?.denied) {
        toast.error(t('Waldo needs access to your contacts.'), { description: t('Turn on Contacts for Waldo in your phone\'s Settings.') });
        setGoogleLoading(false);
      }
    } catch (err) {
      setGoogleLoading(false);
      toast.error(err.message || t('Couldn\'t reach Google. Please try again.'));
    }
  };

  // Google sends people back here (to Updates) once the calendar is connected.
  const connectCalendar = async () => {
    setCalendarLoading(true);
    try {
      const result = await connectGoogleCalendar({ returnTo: '/Updates' });
      if (result?.message) {
        setCalendarNote(result.message);
        setCalendarLoading(false);
      }
    } catch (err) {
      setCalendarLoading(false);
      toast.error(err.message || t('Couldn\'t reach Google. Please try again.'));
    }
  };

  return (
    <div className="rounded-3xl border border-brand/30 bg-brand/5 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">{t('Get started')}</p>
          <h2 className="mt-1 font-display text-2xl text-ink">{tn(stepCount, '{n} step to your first update', '{n} steps to your first update')}</h2>
        </div>
        {onTour && (
          <button type="button" onClick={onTour} className="shrink-0 mt-1 text-xs text-gray-500 underline underline-offset-2 hover:text-ink">
            {t('Show me around')}
          </button>
        )}
      </div>

      <ol className="mt-5 space-y-5">
        {showCalendar && (
          <li className="flex gap-3" data-tour="calendar">
            <StepMark n={1} done={calendarDone} />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">{t('Connect your Google Calendar')}</p>
              {calendarDone ? (
                <p className="mt-1 text-sm text-gray-600">
                  {tx('Connected. Waldo adds trips it finds to your <0>trips</0> and tells your people the day you arrive.', null, [<Link to="/Location" className="underline underline-offset-2 hover:text-ink" />])}
                </p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-gray-600">
                    {t('Waldo spots your trips (flights, hotels, time blocked out) and tells your people the day you land. Only the city and dates are shared.')}
                  </p>
                  <Button type="button" variant="outline" className="mt-3 rounded-full bg-surface" disabled={calendarLoading} onClick={connectCalendar}>
                    {calendarLoading ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <CalendarDays className="w-4 h-4 me-2" />}
                    {calendar.connected ? t('Reconnect Google Calendar') : t('Connect Google Calendar')}
                  </Button>
                  {calendarNote && <p className="mt-2 text-xs text-gray-500">{calendarNote}</p>}
                </>
              )}
            </div>
          </li>
        )}

        <li className="flex gap-3" data-tour="people">
          <StepMark n={n(1)} done={hasPeople} />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink">{t('Add the people you want to keep up with')}</p>
            {hasPeople ? (
              <p className="mt-1 text-sm text-gray-600">
                {rich(tn(peopleCount, '{n} person added. <0>Add someone</0> or <1>see everyone</1>.', '{n} people added. <0>Add someone</0> or <1>see everyone</1>.'), [<button type="button" onClick={() => setShowForm((v) => !v)} className="underline underline-offset-2 hover:text-ink" />, <Link to="/Connections" className="underline underline-offset-2 hover:text-ink" />])}
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-gray-600">
                  {t('Friends, family, the people you keep meaning to write to. They don’t need an account.')}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="rounded-full bg-surface" disabled={googleLoading} onClick={importGoogle}>
                    {googleLoading ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <UserPlus className="w-4 h-4 me-2" />}
                    {isNativeApp() ? t('Pick from your contacts') : t('Pick from Google contacts')}
                  </Button>
                  <Button type="button" variant="outline" className="rounded-full bg-surface" onClick={() => setShowForm((v) => !v)}>
                    <Mail className="w-4 h-4 me-2" />{t('Add by email')}
                  </Button>
                </div>
              </>
            )}

            {showForm && (
              <form
                className="mt-3 flex flex-col sm:flex-row gap-2"
                onSubmit={(e) => { e.preventDefault(); if (email.trim()) add.mutate(); }}
              >
                <Input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Name')} autoComplete="name" className="bg-surface sm:w-40" />
                <Input name="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('Email')} autoComplete="email" className="bg-surface flex-1" />
                <Button type="submit" disabled={add.isPending || !email.trim()} className="rounded-full bg-ink hover:bg-ink/90 text-paper">
                  {add.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t('Add')}
                </Button>
              </form>
            )}
            {CONTACT_EMAILS_ENABLED && (showForm || !hasPeople) && (
              <p className="mt-2 text-xs text-gray-500">{t('Each person gets a short email saying you added them, with a one-click unsubscribe.')}</p>
            )}
          </div>
        </li>

        <li className="flex gap-3" data-tour="first-update">
          <StepMark n={n(2)} done={false} />
          <div className="min-w-0 flex-1">
            <p className={cn('font-medium', hasPeople ? 'text-ink' : 'text-gray-500')}>{t('Share a few photos from your week')}</p>
            <p className="mt-1 text-sm text-gray-600">
              {hasPeople
                ? t('Tap + to add a few photos and a line or two. Everyone you added gets it in their inbox.')
                : t('Once you’ve added someone, a few photos and a line or two is all it takes.')}
            </p>
            {hasPeople && onCompose && (
              <Button type="button" onClick={onCompose} className="mt-3 rounded-full bg-brand hover:bg-brand-dark">
                <Plus className="w-4 h-4 me-1.5" />{t('New update')}
              </Button>
            )}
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
