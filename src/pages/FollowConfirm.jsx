import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CircleAlert, Loader2, UserCheck, UserX } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

// Landing page for both follow emails:
//   ?token=   the follower confirms their address (double opt-in)
//   ?approve= the profile owner approves or declines the follower. This one
//             waits for a click, because mail scanners open links in emails.
export default function FollowConfirm() {
  const params = new URLSearchParams(window.location.search);
  const approveToken = params.get('approve');
  return approveToken ? <OwnerApproval approveToken={approveToken} /> : <FollowerConfirm token={params.get('token')} />;
}

function FollowerConfirm({ token }) {
  const [status, setStatus] = useState('loading'); // loading, success, error
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage(t('This link is invalid.'));
      return;
    }
    waldo.functions.invoke('confirmFollow', { token })
      .then(({ data }) => {
        setStatus('success');
        setMessage(data.alreadySubscribed
          ? t('You\'re already following {owner_name}.', { owner_name: data.owner_name })
          : t('Thanks, your email is confirmed. We\'ve asked {owner_name} to approve you. Once they do, you\'ll get an email whenever they arrive somewhere new, each with a one-click unsubscribe link.', { owner_name: data.owner_name }));
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || t('Something went wrong. Please try again.'));
      });
  }, [token]);

  const icon = status === 'loading' ? Loader2 : status === 'success' ? BellRing : CircleAlert;
  const title = status === 'loading' ? t('Confirming…') : status === 'success' ? t('Request sent') : t('Couldn\'t confirm');

  return (
    <AuthLayout
      icon={icon}
      title={title}
      footer={status !== 'loading' && (
        <>{tx('Want to keep your own travel record? <0>Start a journal</0>', null, [<Link to="/login?mode=signup" className="font-medium text-ink underline underline-offset-4" />])}</>
      )}
    >
      <p className="text-center text-gray-600 leading-relaxed">
        {status === 'loading' ? t('One moment while we confirm your request.') : message}
      </p>
    </AuthLayout>
  );
}

function OwnerApproval({ approveToken }) {
  const [state, setState] = useState({ status: 'loading' }); // loading, pending, approved, declined, error
  const [busy, setBusy] = useState(null);

  const send = (decision) => {
    if (decision) setBusy(decision);
    return waldo.functions.invoke('confirmFollow', { approve_token: approveToken, ...(decision ? { decision } : {}) })
      .then(({ data }) => setState({ status: data.status, follower: data.follower }))
      .catch((err) => setState({ status: 'error', message: err.message || t('Something went wrong. Please try again.') }))
      .finally(() => setBusy(null));
  };

  useEffect(() => { send(null); }, [approveToken]);

  const { status, follower } = state;
  const icon = status === 'loading' ? Loader2 : status === 'approved' ? UserCheck : status === 'declined' ? UserX : status === 'error' ? CircleAlert : BellRing;
  const title = {
    loading: t('One moment…'),
    pending: t('Follow request'),
    approved: t('Approved'),
    declined: t('Declined'),
    error: t('Couldn\'t open this request'),
  }[status];

  return (
    <AuthLayout icon={icon} title={title}>
      {status === 'loading' && <p className="text-center text-gray-600">{t('Loading the request.')}</p>}
      {status === 'error' && <p className="text-center text-gray-600 leading-relaxed">{state.message}</p>}
      {status === 'pending' && (
        <div className="space-y-5">
          <p className="text-center text-gray-600 leading-relaxed">
            {tx('<0>{follower}</0> wants an email when you arrive somewhere new. If you approve, they\'re added to your People and get the city of trips you share, nothing else.', { follower }, [<strong className="text-ink" />])}
          </p>
          <div className="flex gap-3 justify-center">
            <Button onClick={() => send('approve')} disabled={!!busy} className="bg-brand hover:bg-brand-dark gap-2">
              {busy === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
              {t('Approve')}
            </Button>
            <Button variant="outline" onClick={() => send('decline')} disabled={!!busy} className="gap-2">
              {busy === 'decline' ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserX className="w-4 h-4" />}
              {t('Decline')}
            </Button>
          </div>
        </div>
      )}
      {status === 'approved' && (
        <p className="text-center text-gray-600 leading-relaxed">
          {tx('{follower} is now in your <0>People</0> and will hear when you arrive somewhere on a shared trip. You can remove them there anytime.', { follower }, [<Link to="/Connections" className="font-medium text-ink underline underline-offset-4" />])}
        </p>
      )}
      {status === 'declined' && (
        <p className="text-center text-gray-600 leading-relaxed">
          {t('Declined. {follower} won\'t get anything from you, and they aren\'t told.', { follower })}
        </p>
      )}
    </AuthLayout>
  );
}
