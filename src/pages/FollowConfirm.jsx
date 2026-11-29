import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CircleAlert, Loader2 } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import AuthLayout from '@/components/AuthLayout';

// Landing page for the "confirm you want to follow" email (double opt-in).
export default function FollowConfirm() {
  const [status, setStatus] = useState('loading'); // loading, success, error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setStatus('error');
      setMessage('This link is invalid.');
      return;
    }
    waldo.functions.invoke('confirmFollow', { token })
      .then(({ data }) => {
        setStatus('success');
        setMessage(data.alreadySubscribed
          ? `You're already following ${data.owner_name}.`
          : `You'll get an email whenever ${data.owner_name} arrives somewhere new. Every email has a one-click unsubscribe link.`);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || 'Something went wrong. Please try again.');
      });
  }, []);

  const icon = status === 'loading' ? Loader2 : status === 'success' ? BellRing : CircleAlert;
  const title = status === 'loading' ? 'Confirming…' : status === 'success' ? "You're following along" : "Couldn't confirm";

  return (
    <AuthLayout
      icon={icon}
      title={title}
      footer={status !== 'loading' && (
        <>Want to share your own travels? <Link to="/login?mode=signup" className="font-medium text-ink underline underline-offset-4">Start a journal</Link></>
      )}
    >
      <p className="text-center text-gray-600 leading-relaxed">
        {status === 'loading' ? 'One moment while we confirm your subscription.' : message}
      </p>
    </AuthLayout>
  );
}
