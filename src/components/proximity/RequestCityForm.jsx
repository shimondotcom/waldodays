import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Loader2 } from 'lucide-react';
import { requestCity } from '@/proximity/api';

// "Don't see your city?" Records a request (Proximity only covers cities we
// add by hand). If the city turns out to be one we cover, goes to its guide.
export default function RequestCityForm({ initialCity = '', compact = false }) {
  const navigate = useNavigate();
  const [city, setCity] = useState(initialCity);
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [result, setResult] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setState('sending');
    try {
      const data = await requestCity(city.trim(), email.trim());
      if (data?.slug) {
        navigate(`/proximity/${data.slug}`);
        return;
      }
      setResult(data?.label || city.trim());
      setState('sent');
    } catch (err) {
      setResult(err?.response?.data?.error || 'Something went wrong. Please try again.');
      setState('error');
    }
  };

  if (state === 'sent') {
    return (
      <p className="flex items-start gap-2.5 text-[15px] text-ink" role="status">
        <Check className="w-5 h-5 text-brand shrink-0 mt-0.5" />
        <span>
          Thanks! We've noted <strong>{result}</strong>. We add cities as requests come in
          {email ? ', and we’ll email you when it launches.' : '.'}
        </span>
      </p>
    );
  }

  const input = 'w-full h-11 rounded-full border border-gray-300 bg-paper px-4 text-[15px] text-ink placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand';
  return (
    <form onSubmit={submit} className={compact ? 'space-y-2.5' : 'space-y-3'}>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <label className="block">
          <span className="sr-only">City</span>
          <input className={input} required minLength={2} maxLength={120} placeholder="Your city" value={city} onChange={(e) => setCity(e.target.value)} />
        </label>
        <label className="block">
          <span className="sr-only">Email (optional)</span>
          <input className={input} type="email" autoComplete="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={state === 'sending'}
          className="h-11 px-5 rounded-full bg-ink text-paper text-sm font-medium hover:bg-ink/85 transition-colors disabled:opacity-70 inline-flex items-center gap-2"
        >
          {state === 'sending' && <Loader2 className="w-4 h-4 animate-spin" />}
          Request this city
        </button>
        <span className="text-xs text-gray-500">Leave your email and we'll tell you when it launches.</span>
      </div>
      {state === 'error' && <p className="text-sm text-red-600" role="alert">{result}</p>}
    </form>
  );
}
