// Phone contacts in the native app (see docs/native-app.md). The person allows
// Contacts once; after that Waldo re-reads the address book when the app opens
// or comes back to the front (at most every SYNC_EVERY_MS) and sends the names
// and email addresses to googleContacts `sync_phone`, which replaces the
// earlier phone import. Like every import, nobody is added or contacted:
// they appear in Connections → Add from contacts.
import { Contacts } from '@capacitor-community/contacts';
import { App } from '@capacitor/app';
import { waldo } from '@/api/waldoClient';
import { isNativeApp } from '@/lib/native';

const LAST_SYNC = 'waldo_phone_contacts_synced_at';
const SYNC_EVERY_MS = 12 * 60 * 60 * 1000;

/** 'granted' | 'limited' | 'denied' | 'prompt' | 'unavailable' */
export async function phoneContactsPermission() {
  if (!isNativeApp()) return 'unavailable';
  try {
    const { contacts } = await Contacts.checkPermissions();
    return contacts === 'prompt-with-rationale' ? 'prompt' : contacts;
  } catch {
    return 'unavailable';
  }
}

const allowed = (state) => state === 'granted' || state === 'limited';

async function readPhoneContacts() {
  const { contacts } = await Contacts.getContacts({ projection: { name: true, emails: true } });
  const out = [];
  for (const c of contacts || []) {
    const name = c.name?.display || [c.name?.given, c.name?.family].filter(Boolean).join(' ');
    for (const e of c.emails || []) {
      if (e.address) out.push({ name: name || '', email: e.address });
    }
  }
  return out;
}

/**
 * Reads the address book and saves it. Asks for permission when `ask` is true.
 * Resolves to { imported } or { denied: true }.
 */
export async function syncPhoneContacts({ ask = true } = {}) {
  let state = await phoneContactsPermission();
  if (!allowed(state) && ask && state !== 'unavailable') {
    state = (await Contacts.requestPermissions()).contacts;
  }
  if (!allowed(state)) return { denied: true };
  const contacts = await readPhoneContacts();
  const { data } = await waldo.functions.invoke('googleContacts', { action: 'sync_phone', contacts });
  try { localStorage.setItem(LAST_SYNC, String(Date.now())); } catch { /* storage full or blocked */ }
  return { imported: data.imported ?? 0 };
}

let running = false;

/** Quiet re-sync: only if Contacts is already allowed and the last sync is old. */
async function syncIfDue() {
  if (running) return;
  const last = Number(localStorage.getItem(LAST_SYNC) || 0);
  if (!last || Date.now() - last < SYNC_EVERY_MS) return; // never synced: wait for the person to start it
  if (!(await waldo.auth.isAuthenticated())) return;
  running = true;
  try {
    await syncPhoneContacts({ ask: false });
  } catch (err) {
    console.warn('[phone contacts] background sync failed:', err.message);
  } finally {
    running = false;
  }
}

/** Call once at startup: keeps phone contacts current while the app is used. */
export function startPhoneContactsAutoSync() {
  if (!isNativeApp()) return;
  syncIfDue();
  App.addListener('appStateChange', ({ isActive }) => { if (isActive) syncIfDue(); })
    .catch((err) => console.warn('[phone contacts] no app state events:', err.message));
}
