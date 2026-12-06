import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, Loader2, MailCheck } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import AuthLayout from '@/components/AuthLayout';

// /proximity/confirm?token=... (link in the sign-up confirmation email).
export default function ProximityConfirm() {
  const [status, setStatus] = useState('loading');
  const [city, setCity] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setStatus('error');
      setMessage('This link is missing its code. Try the link from the email again.');
      return;
    }
    waldo.functions.invoke('proximityConfirm', { token })
      .then(({ data }) => {
        setCity(data.city);
        setStatus('success');
      })
      .catch((err) => {
        setCity(err?.response?.data?.city || null);
        setMessage(err?.response?.data?.error || 'Something went wrong on our side. Please try the link again in a minute.');
        setStatus('error');
      });
  }, []);

  const icon = status === 'loading' ? Loader2 : status === 'success' ? MailCheck : CircleAlert;
  const title = status === 'loading' ? 'Confirming…' : status === 'success' ? "You're on the list" : "That didn't work";
  const cityLink = city ? `/proximity/${city.slug}` : '/proximity';

  return (
    <AuthLayout icon={icon} title={title} footer={status !== 'loading' && <Link to={cityLink} className="font-medium text-ink underline underline-offset-4">{city ? `See this week in ${city.name}` : 'Browse Proximity'}</Link>}>
      <p className="text-center text-gray-600 leading-relaxed">
        {status === 'loading' && 'One moment.'}
        {status === 'success' && `Proximity ${city?.name || ''} will be in your inbox every Thursday morning. This week's issue is on its way now.`}
        {status === 'error' && message}
      </p>
      {status === 'success' && (
        <div className="mt-6 rounded-2xl bg-paper p-5 text-sm text-gray-700 leading-relaxed">
          <strong className="text-ink">Going somewhere?</strong> Waldo, the makers of Proximity, reads your Google Calendar and emails the people you choose on the day you land, so friends there know you're in town.{' '}
          <Link to={`/login?mode=signup&utm_source=proximity&utm_medium=web&utm_campaign=confirm`} className="font-medium text-brand">Try it free →</Link>
        </div>
      )}
    </AuthLayout>
  );
}
