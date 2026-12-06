// Imported contacts: step 1 of two (Connections → Import). Importing only
// saves names and email addresses in saved_contacts (service role only);
// nobody is added or contacted. Step 2 is Connections → Add from contacts,
// where the person picks who to add (that goes through inviteUser).
//   { action: 'start', account? }     -> { auth_url } to send the user to Google
//                                        (account: preselect that Google account, for a refresh)
//   { action: 'finish', code, state } -> { imported, account } reads one Google account and
//                                        replaces the contacts imported from that account only
//   { action: 'save', contacts, source? } -> { imported } adds contacts from an uploaded file
//                                        (source 'android': picked with the phone's contact picker)
//   { action: 'sync_phone', contacts } -> { imported } the address book from the iOS/Android app
//                                        (src/lib/deviceContacts.js); replaces the earlier phone sync
//   { action: 'list' }                -> { contacts: [{ name, email }], imports: { google?, file?, android?, phone? },
//                                          google_accounts: [{ account, count, imported_at }] }
//                                        (account null: imported before accounts were recorded)
//   { action: 'clear', google_account? } -> { cleared: true } deletes all your imported contacts,
//                                        or with google_account only that account's ('' = account null)
// Google sends people back to /google/callback (src/pages/GoogleCallback.jsx),
// the redirect URI already registered for the calendar. The access is one-off:
// no refresh token is asked for and the token is never stored.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { authorizationUrl, exchangeCode } from '../_shared/googleCalendar.ts';
import { type Contact, saveContacts } from '../_shared/savedContacts.ts';

const STATE_TTL_MS = 30 * 60 * 1000;
const CONTACTS = 'https://www.googleapis.com/auth/contacts.readonly';
const OTHER_CONTACTS = 'https://www.googleapis.com/auth/contacts.other.readonly';
const MAX_PAGES = 10; // up to 10,000 of each kind
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// deno-lint-ignore no-explicit-any
async function savedContacts(db: any, userId: string): Promise<any[]> {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('saved_contacts').select('name, email, source, account, created_date')
      .eq('user_id', userId).order('email_key').range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

// deno-lint-ignore no-explicit-any
async function people(token: string, path: string, params: Record<string, string>): Promise<any[]> {
  const out = [];
  let pageToken = '';
  for (let page = 0; page < MAX_PAGES; page++) {
    const qs = new URLSearchParams({ ...params, pageSize: '1000', ...(pageToken ? { pageToken } : {}) });
    const res = await fetch(`https://people.googleapis.com/v1/${path}?${qs}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.error?.message || String(res.status);
      if (/has not been used|is disabled/i.test(msg)) throw new Error('Google Contacts isn\'t switched on for Waldo yet (People API).');
      throw new Error(`Google Contacts: ${msg}`);
    }
    out.push(...(data.connections || data.otherContacts || []));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

serve(async (req) => {
  try {
    const user = await createClientFromRequest(req).auth.me();
    if (!user) return Response.json({ error: 'Please sign in to Waldo first.' }, { status: 401 });
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    if ((body.action === 'start' || body.action === 'finish') && !Deno.env.get('GOOGLE_CLIENT_ID')) {
      return Response.json({ error: 'Google isn\'t set up on this server yet.' }, { status: 503 });
    }

    if (body.action === 'start') {
      await db.from('calendar_oauth_states').delete().lt('created_date', new Date(Date.now() - STATE_TTL_MS).toISOString());
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      // '.c' tells GoogleCallback this is a contacts import.
      const state = `${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}.c`;
      const { error } = await db.from('calendar_oauth_states').insert({ state, user_id: user.id });
      if (error) throw new Error(error.message);
      const hint = typeof body.account === 'string' && EMAIL.test(body.account) ? body.account : undefined;
      return Response.json({ auth_url: authorizationUrl(state, ['openid', 'email', CONTACTS, OTHER_CONTACTS], true, hint) });
    }

    if (body.action === 'finish') {
      const { code, state } = body;
      if (!code || !state) return Response.json({ error: 'Google didn\'t send the contacts back. Please try again.' }, { status: 400 });
      const { data: saved } = await db.from('calendar_oauth_states').select('*').eq('state', state).maybeSingle();
      await db.from('calendar_oauth_states').delete().eq('state', state);
      if (!saved || saved.user_id !== user.id || Date.now() - Date.parse(saved.created_date) > STATE_TTL_MS) {
        return Response.json({ error: 'This link has expired. Please try the import again.' }, { status: 400 });
      }

      const tokens = await exchangeCode(code);
      const hasContacts = tokens.granted.includes(CONTACTS);
      const hasOther = tokens.granted.includes(OTHER_CONTACTS);
      if (!hasContacts && !hasOther) {
        return Response.json({ error: 'Waldo needs to see your contacts to import them. Please try again and leave the contacts boxes ticked.' }, { status: 400 });
      }

      // Saved contacts first, then people you've emailed ("Other contacts").
      const lists = await Promise.all([
        hasContacts ? people(tokens.access_token, 'people/me/connections', { personFields: 'names,emailAddresses', sortOrder: 'FIRST_NAME_ASCENDING' }) : [],
        hasOther ? people(tokens.access_token, 'otherContacts', { readMask: 'names,emailAddresses' }) : [],
      ]);

      const own = new Set([user.email, tokens.google_email].filter(Boolean).map((e) => String(e).toLowerCase()));
      const seen = new Set<string>();
      const contacts: Contact[] = [];
      for (const person of lists.flat()) {
        const name = person.names?.[0]?.displayName || '';
        for (const e of person.emailAddresses || []) {
          const email = String(e.value || '').trim();
          const key = email.toLowerCase();
          if (!EMAIL.test(email) || seen.has(key) || own.has(key)) continue;
          seen.add(key);
          contacts.push({ name: name || email.split('@')[0], email });
        }
      }

      const account = tokens.google_email ? String(tokens.google_email).toLowerCase() : null;
      const imported = await saveContacts(db, user.id, contacts, 'google', [], account);
      return Response.json({ imported, account });
    }

    if (body.action === 'save') {
      if (!Array.isArray(body.contacts)) return Response.json({ error: 'No contacts were sent.' }, { status: 400 });
      // 'android' = picked with the phone's contact picker (ContactImport.jsx).
      const source = body.source === 'android' ? 'android' : 'file';
      const imported = await saveContacts(db, user.id, body.contacts, source, [user.email]);
      return Response.json({ imported });
    }

    if (body.action === 'sync_phone') {
      if (!Array.isArray(body.contacts)) return Response.json({ error: 'No contacts were sent.' }, { status: 400 });
      const imported = await saveContacts(db, user.id, body.contacts, 'phone', [user.email]);
      return Response.json({ imported });
    }

    if (body.action === 'list') {
      const rows = await savedContacts(db, user.id);
      const own = String(user.email || '').toLowerCase();
      // deno-lint-ignore no-explicit-any
      const imports: Record<string, any> = {};
      // deno-lint-ignore no-explicit-any
      const accounts = new Map<string | null, any>();
      const tally = (i: { count: number; imported_at: string }, r: { created_date: string }) => {
        i.count++;
        if (r.created_date > i.imported_at) i.imported_at = r.created_date;
      };
      for (const r of rows) {
        tally(imports[r.source] ||= { count: 0, imported_at: r.created_date }, r);
        if (r.source !== 'google') continue;
        const key = r.account || null;
        if (!accounts.has(key)) accounts.set(key, { account: key, count: 0, imported_at: r.created_date });
        tally(accounts.get(key), r);
      }
      return Response.json({
        contacts: rows.filter((r) => r.email.toLowerCase() !== own).map((r) => ({ name: r.name, email: r.email }))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
        imports,
        google_accounts: [...accounts.values()]
          .sort((a, b) => (a.account === null ? 1 : b.account === null ? -1 : a.account.localeCompare(b.account))),
      });
    }

    if (body.action === 'clear') {
      let q = db.from('saved_contacts').delete().eq('user_id', user.id);
      if (typeof body.google_account === 'string') {
        q = q.eq('source', 'google');
        q = body.google_account ? q.eq('account', body.google_account.toLowerCase()) : q.is('account', null);
      }
      const { error } = await q;
      if (error) throw new Error(error.message);
      return Response.json({ cleared: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[googleContacts]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
