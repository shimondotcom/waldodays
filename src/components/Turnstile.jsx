import { useEffect, useRef } from 'react';
import { isNativeApp } from '@/lib/native';
import { t } from '@/lib/i18n';

// Cloudflare Turnstile, the bot check on sign-up forms.
// Renders nothing until VITE_TURNSTILE_SITE_KEY is set, so forms keep working
// without it. `onToken` gets a fresh token, or '' when it expires or fails.
// A token is single-use: after a failed submit, bump `resetKey` to get a new one.
// Off in the iOS/Android app: its pages aren't on a domain Turnstile can be set
// up for (capacitor://localhost), so the widget would never pass.
export const TURNSTILE_SITE_KEY = isNativeApp() ? '' : (import.meta.env.VITE_TURNSTILE_SITE_KEY || '');

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise = null;

function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => { scriptPromise = null; reject(new Error(t('Could not load the bot check'))); };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export default function Turnstile({ onToken, resetKey = 0, className = '' }) {
  const ref = useRef(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !ref.current) return undefined;
    let widgetId = null;
    let cancelled = false;
    onTokenRef.current('');
    loadScript().then((turnstile) => {
      if (cancelled || !ref.current) return;
      widgetId = turnstile.render(ref.current, {
        sitekey: TURNSTILE_SITE_KEY,
        size: 'flexible',
        appearance: 'interaction-only',
        callback: (token) => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(''),
        'error-callback': () => onTokenRef.current(''),
      });
    }).catch(() => onTokenRef.current(''));
    return () => {
      cancelled = true;
      if (widgetId !== null && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={ref} className={className} />;
}

// A field people never see or fill in. Form-filling bots usually do.
export function Honeypot({ value, onChange }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
      <label>
        {t('Website')}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}
