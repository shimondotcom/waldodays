import React from 'react'
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { DirectionProvider } from '@radix-ui/react-direction'
import '@/index.css'
import { language } from '@/lib/i18n'
import { loadLanguage } from '@/lib/loadLanguage'
import { isNativeApp } from '@/lib/native'

const native = isNativeApp();

async function start() {
  // The app is imported after its language is loaded, because its modules
  // translate their constants as they load (see src/lib/i18n.js).
  await loadLanguage();
  const [{ default: App }, { startPhoneContactsAutoSync }] = await Promise.all([
    import('@/App.jsx'),
    import('@/lib/deviceContacts'),
  ]);

  if (native) {
    // The iOS/Android app opens on "/": skip the marketing homepage. Login sends
    // people who are already signed in straight on to Post.
    if (window.location.pathname === '/') window.history.replaceState(null, '', '/login?next=%2FUpdates');
    startPhoneContactsAutoSync();
  }

  ReactDOM.createRoot(document.getElementById('root')).render(
    // <React.StrictMode>
    <DirectionProvider dir={language().rtl ? 'rtl' : 'ltr'}>
      <App />
      {/* Vercel Web Analytics: page views, referrers and utm_* from email links. Turn it on in the Vercel project's Analytics tab. Website only. */}
      {!native && <Analytics />}
      {/* Vercel Speed Insights: performance monitoring. Turn it on in the Vercel project's Speed Insights tab. Website only. */}
      {!native && <SpeedInsights />}
    </DirectionProvider>
    // </React.StrictMode>,
  )
}

start();
