import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff, CircleAlert, Loader2, MailX } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';

// Two kinds of link:
//  - ?token=...: someone who gets a Waldo user's emails (from the invite or
//    any update) opts out of that person's updates (unsubscribeConnection).
//    The page first says who it's for and asks for one click, so link
//    scanners in mail systems that open every link can't opt people out.
//  - ?type=reminder&u=...&t=...: a Waldo user turns off their own Sunday
//    "share your week" reminder (unsubscribeReminder).
//  - ?type=limits&u=...&t=...: a Waldo user turns off day-limit alerts.
export default function Unsubscribe() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get('type');
  const isReminder = type === 'reminder' || type === 'limits';
  const token = params.get('token');

  // loading, confirm, working, success, error
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [ownerName, setOwnerName] = useState('');

  const fail = (error) => {
    setStatus('error');
    setMessage(error?.message || 'Something went wrong on our side. Please try the link again in a minute.');
  };

  useEffect(() => {
    const load = async () => {
      if (isReminder) {
        try {
          const { data } = await waldo.functions.invoke('unsubscribeReminder', { u: params.get('u'), t: params.get('t'), type });
          if (data?.error) throw new Error(data.error);
          setStatus('success');
          setMessage(type === 'limits'
            ? "You won't get day-limit alerts any more. You can turn them back on from your Dashboard."
            : "You won't get the Sunday \"How was your week?\" email any more.");
        } catch (error) {
          fail(error);
        }
        return;
      }
      if (!token) {
        fail(new Error('This link is missing its unsubscribe code. Try the link from the email again.'));
        return;
      }
      try {
        const { data } = await waldo.functions.invoke('unsubscribeConnection', { token, preview: true });
        if (data?.error) throw new Error(data.error);
        if (data?.alreadyDone) {
          setStatus('success');
          setMessage("You're already off this list. You won't get any more updates from this person.");
          return;
        }
        setOwnerName(data?.ownerName || '');
        setStatus('confirm');
      } catch (error) {
        console.error('Unsubscribe lookup failed', error);
        fail(error);
      }
    };
    load();
  }, []);

  const optOut = async () => {
    setStatus('working');
    try {
      const { data } = await waldo.functions.invoke('unsubscribeConnection', { token });
      if (data?.error) throw new Error(data.error);
      setStatus('success');
      setMessage(ownerName
        ? `You won't get any more updates from ${ownerName}, and they can't add you again.`
        : "You won't get any more updates from this person, and they can't add you again.");
    } catch (error) {
      console.error('Unsubscribe failed', error);
      fail(error);
    }
  };

  const who = ownerName || 'this person';

  if (status === 'confirm' || status === 'working') {
    return (
      <AuthLayout
        icon={MailX}
        title="Opt out?"
        footer={<Link to="/" className="font-medium text-ink underline underline-offset-4">What is Waldo?</Link>}
      >
        <p className="text-center text-gray-600 leading-relaxed">
          <strong className="text-ink">{ownerName || 'Someone'}</strong> added you on Waldo, so you get emails with
          photos and travel updates from them. If you'd rather not, that's completely fine.
        </p>
        <Button
          size="lg"
          className="w-full mt-6 h-14 rounded-full text-base bg-brand hover:bg-brand/90 text-white"
          onClick={optOut}
          disabled={status === 'working'}
        >
          {status === 'working'
            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Opting you out…</>
            : `Stop getting updates from ${who}`}
        </Button>
        <p className="text-center text-sm text-gray-500 mt-4">
          They won't be able to add you again. Want to keep getting them? Just close this page.
        </p>
      </AuthLayout>
    );
  }

  const icon = status === 'loading' ? Loader2 : status === 'success' ? BellOff : CircleAlert;
  const title = status === 'loading' ? 'One moment…' : status === 'success' ? "You're opted out" : "That didn't work";

  return (
    <AuthLayout
      icon={icon}
      title={title}
      footer={status !== 'loading' && <Link to="/" className="font-medium text-ink underline underline-offset-4">What is Waldo?</Link>}
    >
      <p className="text-center text-gray-600 leading-relaxed">
        {status === 'loading' ? 'Looking up your email preferences.' : message}
      </p>
      {status === 'success' && isReminder && (
        <p className="text-center text-sm text-gray-500 mt-4">
          Changed your mind? Turn it back on in your <Link to="/Profile" className="underline underline-offset-4">settings</Link>.
        </p>
      )}
    </AuthLayout>
  );
}
