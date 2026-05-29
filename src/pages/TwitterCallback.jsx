import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

export default function TwitterCallback() {
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const handleCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const oauthToken = params.get('oauth_token');
      const oauthVerifier = params.get('oauth_verifier');
      const waldoUserId = params.get('waldo_user_id');
      const waldoUserEmail = params.get('waldo_user_email');

      if (!oauthToken || !oauthVerifier) {
        setStatus('error');
        setMessage('Authorization was denied or failed.');
        return;
      }

      const res = await base44.functions.invoke('twitterOAuthCallback', {
        oauth_token: oauthToken,
        oauth_verifier: oauthVerifier,
        waldo_user_id: waldoUserId,
        waldo_user_email: waldoUserEmail,
      });

      if (res.data?.success) {
        setStatus('success');
        setMessage(`Connected as @${res.data.twitter_username}`);
        // Close this popup/tab after a short delay
        setTimeout(() => window.close(), 2000);
      } else {
        setStatus('error');
        setMessage(res.data?.error || 'Something went wrong.');
      }
    };

    handleCallback();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-xl border border-gray-200 p-8 max-w-sm w-full text-center space-y-4">
        {status === 'loading' && (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-[#1DA1F2] mx-auto" />
            <p className="text-gray-600">Connecting your Twitter account...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle className="w-8 h-8 text-green-500 mx-auto" />
            <p className="font-semibold text-gray-900">Twitter Connected!</p>
            <p className="text-sm text-gray-500">{message}</p>
            <p className="text-xs text-gray-400">This window will close automatically...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="font-semibold text-gray-900">Connection Failed</p>
            <p className="text-sm text-gray-500">{message}</p>
            <button onClick={() => window.close()} className="text-sm text-[#1DA1F2] hover:underline">
              Close window
            </button>
          </>
        )}
      </div>
    </div>
  );
}