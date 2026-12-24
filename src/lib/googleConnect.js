import { waldo } from '@/api/waldoClient';
import { isNativeApp, SITE_URL } from '@/lib/native';
import { syncPhoneContacts } from '@/lib/deviceContacts';
import { t } from '@/lib/i18n';

// The two Google hand-offs used by onboarding (Get started card and the
// first-run tour): connect Google Calendar, and pick people from contacts.
// Both leave the page on success.

// Where GoogleCallback goes once a calendar is connected (default: /Location).
export const CALENDAR_NEXT_KEY = 'waldo_calendar_next';

// Set by GoogleAppSignIn: this Google sign-in was started by the iPhone app,
// so GoogleCallback hands the result back to it (waldo://auth/google).
export const APP_SIGNIN_KEY = 'waldo_app_signin';
export const APP_SIGNIN_RETURN = 'waldo://auth/google';

// Resolves with { message } when nothing navigated (the app hands off to the
// browser); throws on failure.
export async function connectGoogleCalendar({ returnTo = '/Location', autoShare = true } = {}) {
  // Google blocks its sign-in inside apps: connect on the website instead.
  if (isNativeApp()) {
    window.open(`${SITE_URL}${returnTo}`, '_blank');
    return { message: t('Connect your calendar on waldodays.com in Safari (sign in there if asked), then come back.') };
  }
  sessionStorage.setItem(CALENDAR_NEXT_KEY, returnTo);
  const { data } = await waldo.functions.invoke('googleCalendarConnect', { action: 'start', auto_share: autoShare });
  window.location.assign(data.auth_url);
  return null;
}

// Google contacts on the web, the phone's contacts in the app; either way
// Connections then opens the contact picker. Resolves with { denied: true }
// when the phone refused access.
export async function pickContacts() {
  if (isNativeApp()) {
    const result = await syncPhoneContacts({ ask: true });
    if (result.denied) return { denied: true };
    sessionStorage.setItem('waldo_contacts_imported', String(result.imported));
    window.location.href = '/Connections';
    return null;
  }
  const { data } = await waldo.functions.invoke('googleContacts', { action: 'start' });
  window.location.href = data.auth_url;
  return null;
}
