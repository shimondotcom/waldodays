// The iOS and Android apps (Capacitor, see docs/native-app.md) run this same
// web app from the bundled build. In there the page's origin is
// capacitor://localhost (iOS) or https://localhost (Android), so anything that
// leaves the app and has to come back (email links, Google OAuth) uses the
// website's address instead, and some web-only flows are hidden.
import { Capacitor } from '@capacitor/core';

export const isNativeApp = () => Capacitor.isNativePlatform();

/** 'ios' | 'android' | 'web' */
export const nativePlatform = () => Capacitor.getPlatform();

/** The public website, for links that must open outside the app. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://www.waldo.community').replace(/\/$/, '');

/** The origin to put in links that come back to Waldo (email links, redirects). */
export const linkOrigin = () => (isNativeApp() ? SITE_URL : window.location.origin);
