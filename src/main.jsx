import React from 'react'
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import App from '@/App.jsx'
import '@/index.css'
import { isNativeApp } from '@/lib/native'
import { startPhoneContactsAutoSync } from '@/lib/deviceContacts'

const native = isNativeApp();

if (native) {
  // The iOS/Android app opens on "/": skip the marketing homepage. Login sends
  // people who are already signed in straight on to Post.
  if (window.location.pathname === '/') window.history.replaceState(null, '', '/login?next=%2FUpdates');
  startPhoneContactsAutoSync();
}

ReactDOM.createRoot(document.getElementById('root')).render(
  // <React.StrictMode>
  <>
    <App />
    {/* Vercel Web Analytics: page views, referrers and utm_* from email links. Turn it on in the Vercel project's Analytics tab. Website only. */}
    {!native && <Analytics />}
    {/* Vercel Speed Insights: performance monitoring. Turn it on in the Vercel project's Speed Insights tab. Website only. */}
    {!native && <SpeedInsights />}
  </>
  // </React.StrictMode>,
)
