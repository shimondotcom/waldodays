import { useState } from 'react';
import { CalendarDays, Loader2, Plane, Users, Lock } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';

// Waldo runs on your calendar, so connecting Google Calendar is a required
// step: the Layout shows this instead of the app until a calendar is
// connected (new accounts right after sign-up, and existing accounts that
// never connected one). See useCalendarGate in Layout.jsx.
export default function ConnectCalendarGate({ isNewAccount = false }) {
  const { logout } = useAuth();
  const [autoShare, setAutoShare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const connect = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await waldo.functions.invoke('googleCalendarConnect', { action: 'start', auto_share: autoShare });
      window.location.assign(data.auth_url);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      icon={CalendarDays}
      title={isNewAccount ? 'One last step' : 'Connect your calendar'}
      subtitle={isNewAccount
        ? 'Waldo runs on your calendar. Connect Google Calendar to finish setting up your account.'
        : 'Waldo now runs on your calendar. Connect Google Calendar to keep using Waldo.'}
      footer={
        <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => logout()}>
          Sign out
        </button>
      }
    >
      <ul className="space-y-3 text-sm text-gray-600">
        <li className="flex gap-3">
          <Plane className="w-4 h-4 mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          <span>Waldo finds your trips in your calendar: flights, hotel stays and trips you've blocked out.</span>
        </li>
        <li className="flex gap-3">
          <Users className="w-4 h-4 mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          <span>On the day you arrive, the people you choose get a short email, so friends nearby know you're in town.</span>
        </li>
        <li className="flex gap-3">
          <Lock className="w-4 h-4 mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          <span>Waldo only reads your events. Only the city and dates of a trip are shared, never event names or who you're with.</span>
        </li>
      </ul>

      <label className="flex items-center justify-between gap-4 mt-6 py-3 border-t border-gray-100 cursor-pointer">
        <span>
          <span className="block text-sm font-medium text-gray-900">Share trips automatically</span>
          <span className="block text-xs text-gray-400">
            {autoShare
              ? 'Your people hear about each trip on the day you arrive.'
              : 'Trips wait in your journal until you tap Share.'}
          </span>
        </span>
        <Switch checked={autoShare} onCheckedChange={setAutoShare} />
      </label>

      {error && <p className="text-sm text-red-600 mt-3" role="alert">{error}</p>}

      <Button onClick={connect} disabled={busy} className="w-full h-11 mt-4 rounded-full bg-brand hover:bg-brand-dark text-white gap-2">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarDays className="w-4 h-4" />}
        Connect Google Calendar
      </Button>

      <p className="text-xs text-gray-400 text-center mt-4">
        Outlook, Apple and other calendars are coming soon.
      </p>
    </AuthLayout>
  );
}
