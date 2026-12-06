import { useEffect, useState } from 'react';
import { Check, ChevronDown, Loader2, Mail } from 'lucide-react';
import { getCities, subscribe } from '@/proximity/api';
import RequestCityForm from '@/components/proximity/RequestCityForm';
import Turnstile, { Honeypot, TURNSTILE_SITE_KEY } from '@/components/Turnstile';

// Newsletter sign-up with a city picker (only cities Proximity covers).
// "Don't see your city?" opens the request form instead of adding a city.
// `stacked`: city and email side by side with the button below, for narrow cards.
export default function NewsletterSignup({ defaultCity = '', stacked = false }) {
  const [cities, setCities] = useState([]);
  const [slug, setSlug] = useState(defaultCity);
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [captcha, setCaptcha] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);
  const [website, setWebsite] = useState(''); // honeypot

  useEffect(() => {
    getCities().then(setCities).catch(() => setCities([]));
  }, []);

  const cityName = cities.find((c) => c.slug === slug)?.name;

  const submit = async (e) => {
    e.preventDefault();
    if (!slug) {
      setError('Pick your city first.');
      setState('error');
      return;
    }
    if (TURNSTILE_SITE_KEY && !captcha) {
      setError('One moment: we\'re checking you\'re not a bot. Try again in a second.');
      setState('error');
      return;
    }
    setState('sending');
    setError('');
    try {
      await subscribe(slug, email, { captchaToken: captcha, website });
      setState('sent');
    } catch (err) {
      setError(err?.response?.data?.error || 'Something went wrong. Please try again.');
      setState('error');
      setCaptchaReset((n) => n + 1);
    }
  };

  if (state === 'sent') {
    return (
      <p className="flex items-start gap-2.5 text-[15px] text-ink" role="status">
        <Check className="w-5 h-5 text-brand shrink-0 mt-0.5" />
        <span>Almost there: we sent a link to <strong>{email}</strong> to confirm Proximity {cityName}.</span>
      </p>
    );
  }

  const field = 'h-12 rounded-full border border-gray-300 bg-paper text-[15px] text-ink focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand';
  return (
    <div>
      <form onSubmit={submit} className={`relative ${stacked ? 'grid gap-2.5 sm:grid-cols-2' : 'flex flex-col md:flex-row gap-2.5'}`}>
        <Honeypot value={website} onChange={setWebsite} />
        <label className={stacked ? 'relative' : 'relative md:w-56 shrink-0'}>
          <span className="sr-only">Your city</span>
          <select
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            className={`${field} w-full appearance-none pl-5 pr-10 ${slug ? '' : 'text-gray-400'}`}
          >
            <option value="" disabled>Choose your city</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug} className="text-ink">{c.name}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
        </label>
        <label className="relative flex-1">
          <span className="sr-only">Email address</span>
          <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${field} w-full pl-11 pr-4 placeholder:text-gray-400`}
          />
        </label>
        <button
          type="submit"
          disabled={state === 'sending'}
          className={`h-12 px-6 rounded-full bg-brand hover:bg-brand-dark text-white font-medium transition-colors disabled:opacity-70 inline-flex items-center justify-center gap-2 ${stacked ? 'sm:col-span-2' : ''}`}
        >
          {state === 'sending' && <Loader2 className="w-4 h-4 animate-spin" />}
          Subscribe
        </button>
      </form>
      <Turnstile onToken={setCaptcha} resetKey={captchaReset} className="mt-3" />
      {state === 'error' && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
      <div className="mt-4">
        {requesting ? (
          <div className="rounded-2xl border border-gray-200 bg-paper/60 p-4"><RequestCityForm compact /></div>
        ) : (
          <button type="button" onClick={() => setRequesting(true)} className="text-sm text-gray-600 underline underline-offset-4 hover:text-ink">
            Don't see your city? Request it
          </button>
        )}
      </div>
    </div>
  );
}
