import { useState } from 'react';
import { Check, Loader2, Mail } from 'lucide-react';
import { subscribe } from '@/proximity/api';

// "Get Proximity <City> every Thursday". api/proximity.js renders the same
// markup (without the behaviour) for the server-rendered page.
export default function SubscribeBox({ city, title = "", note = "" }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      await subscribe(city.slug, email);
      setState('sent');
    } catch (err) {
      setError(err?.response?.data?.error || 'Something went wrong. Please try again.');
      setState('error');
    }
  };

  return (
    <div className="rounded-3xl border border-gray-200 bg-surface p-6 sm:p-7">
      <p className="font-display text-2xl leading-tight text-ink">{title || `Get Proximity ${city.name} every Thursday`}</p>
      <p className="mt-2 text-sm text-gray-600 leading-relaxed">
        {note || 'The best things to do this week, in your inbox before the weekend. Free, one click to unsubscribe.'}
      </p>
      {state === 'sent' ? (
        <p className="mt-5 flex items-start gap-2.5 text-[15px] text-ink" role="status">
          <Check className="w-5 h-5 text-brand shrink-0 mt-0.5" />
          <span>Check your inbox: we sent a link to confirm <strong>{email}</strong>.</span>
        </p>
      ) : (
        <form onSubmit={submit} className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <label className="sr-only" htmlFor={`sub-${city.slug}`}>Email address</label>
          <div className="relative flex-1">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
            <input
              id={`sub-${city.slug}`}
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 rounded-full border border-gray-300 bg-paper pl-11 pr-4 text-[15px] text-ink placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand"
            />
          </div>
          <button
            type="submit"
            disabled={state === 'sending'}
            className="h-12 px-6 rounded-full bg-brand hover:bg-brand-dark text-white font-medium transition-colors disabled:opacity-70 inline-flex items-center justify-center gap-2"
          >
            {state === 'sending' && <Loader2 className="w-4 h-4 animate-spin" />}
            Subscribe
          </button>
        </form>
      )}
      {state === 'error' && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}
