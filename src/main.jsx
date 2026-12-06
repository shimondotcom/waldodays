import React from 'react'
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import App from '@/App.jsx'
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  // <React.StrictMode>
  <>
    <App />
    {/* Vercel Web Analytics: page views, referrers and utm_* from email links. Turn it on in the Vercel project's Analytics tab. */}
    <Analytics />
  </>
  // </React.StrictMode>,
)
