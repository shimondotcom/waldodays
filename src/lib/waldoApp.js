// The Waldo iPhone app (mobile/, Expo) shows this website in a WebView and
// adds one native thing: automatic check-ins in the background. Before the
// page loads, the app injects `window.WaldoApp`:
//   { autoCheckIn: boolean, lastCheckIn: { city, country, at } | null,
//     send(message) }
// and announces changes with a `waldoapp` window event. This file is the
// website's side of that. Outside the app none of it exists, so the website
// behaves as before. (Different from src/lib/native.js, which is the
// Capacitor build bundled into the app.)
import { useEffect, useState } from 'react';

export const inWaldoApp = () => typeof window !== 'undefined' && !!window.WaldoApp;

export function useWaldoApp() {
  const [state, setState] = useState(() => (inWaldoApp()
    ? { autoCheckIn: !!window.WaldoApp.autoCheckIn, lastCheckIn: window.WaldoApp.lastCheckIn || null, busy: false, error: null }
    : null));

  useEffect(() => {
    if (!inWaldoApp()) return undefined;
    const onEvent = (e) => setState((s) => ({ ...s, ...e.detail, busy: false }));
    window.addEventListener('waldoapp', onEvent);
    return () => window.removeEventListener('waldoapp', onEvent);
  }, []);

  const setAutoCheckIn = (on) => {
    setState((s) => ({ ...s, busy: true, error: null }));
    window.WaldoApp.send({ type: 'setAutoCheckIn', on });
  };

  return state && { ...state, setAutoCheckIn };
}
