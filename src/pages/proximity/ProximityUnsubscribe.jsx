import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff, CircleAlert, Loader2 } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import AuthLayout from '@/components/AuthLayout';

// /proximity/unsubscribe?token=... (link in every issue).
export default function ProximityUnsubscribe() {
  const [status, setStatus] = useState('loading');
  const [city, setCity] = useState(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setStatus('error');
      return;
    }
    waldo.functions.invoke('proximityUnsubscribe', { token })
      .then(({ data }) => {
        setCity(data.city);
        setStatus('success');
      })
      .catch(() => setStatus('error'));
  }, []);

  const icon = status === 'loading' ? Loader2 : status === 'success' ? BellOff : CircleAlert;
  const title = status === 'loading' ? 'Unsubscribing…' : status === 'success' ? "You're unsubscribed" : "That didn't work";
  return (
    <AuthLayout icon={icon} title={title} footer={status !== 'loading' && <Link to="/proximity" className="font-medium text-ink underline underline-offset-4">Browse Proximity</Link>}>
      <p className="text-center text-gray-600 leading-relaxed">
        {status === 'loading' && 'One moment.'}
        {status === 'success' && `You won't get Proximity ${city?.name || ''} any more. The guide stays on the web whenever you want it.`}
        {status === 'error' && 'This link is invalid or has expired. Try the link from the latest email again.'}
      </p>
    </AuthLayout>
  );
}
