import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff, CircleAlert, Loader2 } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import AuthLayout from '@/components/AuthLayout';

export default function Unsubscribe() {
  const [status, setStatus] = useState('loading'); // loading, success, error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const unsubscribe = async () => {
      const token = new URLSearchParams(window.location.search).get('token');
      if (!token) {
        setStatus('error');
        setMessage('This link is missing its unsubscribe code. Try the link from the email again.');
        return;
      }
      try {
        const { data } = await waldo.functions.invoke('unsubscribeConnection', { token });
        if (data?.error) {
          setStatus('error');
          setMessage(data.error);
        } else {
          setStatus('success');
          setMessage("You won't get any more location emails from this person.");
        }
      } catch (error) {
        console.error('Unsubscribe failed', error);
        setStatus('error');
        setMessage('Something went wrong on our side. Please try the link again in a minute.');
      }
    };
    unsubscribe();
  }, []);

  const icon = status === 'loading' ? Loader2 : status === 'success' ? BellOff : CircleAlert;
  const title = status === 'loading' ? 'Unsubscribing…' : status === 'success' ? "You're unsubscribed" : "That didn't work";

  return (
    <AuthLayout
      icon={icon}
      title={title}
      footer={status !== 'loading' && <Link to="/" className="font-medium text-ink underline underline-offset-4">What is Waldo?</Link>}
    >
      <p className="text-center text-gray-600 leading-relaxed">
        {status === 'loading' ? 'One moment while we update your email preferences.' : message}
      </p>
      {status === 'success' && (
        <p className="text-center text-sm text-gray-500 mt-4">
          Changed your mind? Ask them to add you again on Waldo.
        </p>
      )}
    </AuthLayout>
  );
}
