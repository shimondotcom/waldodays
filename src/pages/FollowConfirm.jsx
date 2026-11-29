import { useEffect, useState } from 'react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';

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
          : `You're now following ${data.owner_name}. You'll get an email when they travel somewhere new.`);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || 'Something went wrong. Please try again.');
      });
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex items-center justify-center">
            {status === 'loading' && <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />}
            {status === 'success' && <CheckCircle2 className="w-12 h-12 text-green-500" />}
            {status === 'error' && <XCircle className="w-12 h-12 text-red-500" />}
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">
            {status === 'loading' && 'Confirming…'}
            {status === 'success' && "You're in"}
            {status === 'error' && "Couldn't confirm"}
          </CardTitle>
          <CardDescription>Location Updates</CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-6">
          <p className="text-gray-600">{message}</p>
          {status !== 'loading' && (
            <Button onClick={() => { window.location.href = '/'; }} variant="outline">
              Go to Waldo
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
