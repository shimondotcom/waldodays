// Import people from Google Contacts (Connections page → Import → Google Contacts).
//   { action: 'start' }               -> { auth_url } to send the user to Google
//   { action: 'finish', code, state } -> { contacts: [{ name, email }] } (and saves them)
//   { action: 'list' }                -> { contacts, saved_at } (the saved list, or empty)
//   { action: 'clear' }               -> { cleared: true } (deletes the saved list)
// Google sends people back to /google/callback (src/pages/GoogleCallback.jsx),
// the redirect URI already registered for the calendar. The access is one-off:
// no refresh token is asked for and the token is never stored. The names and
// email addresses are saved in saved_contacts (service role only) so the
// person can come back and add more people later; a new import replaces them.
// Nobody is added as a connection here; the browser shows the list and the
// person picks who to add.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { authorizationUrl, exchangeCode } from '../_shared/googleCalendar.ts';

const STATE_TTL_MS = 30 * 60 * 1000;
const CONTACTS = 'https://www.googleapis.com/auth/contacts.readonly';
const OTHER_CONTACTS = 'https://www.googleapis.com/auth/contacts.other.readonly';
const MAX_PAGES = 10; // up to 10,000 of each kind

type Contact = { name: string; email: string };

// deno-lint-ignore no-explicit-any
async function savedContacts(db: any, userId: string) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('saved_contacts').select('name, email, created_date')
      .eq('user_id', userId).order('created_date').order('email_key').range(from, from + 999);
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
    if (!Deno.env.get('GOOGLE_CLIENT_ID')) {
      return Response.json({ error: 'Google isn\'t set up on this server yet.' }, { status: 503 });
    }
    const user = await createClientFromRequest(req).auth.me();
    if (!user) return Response.json({ error: 'Please sign in to Waldo first.' }, { status: 401 });
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    if (body.action === 'start') {
      await db.from('calendar_oauth_states').delete().lt('created_date', new Date(Date.now() - STATE_TTL_MS).toISOString());
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      // '.c' tells GoogleCallback this is a contacts import.
      const state = `${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}.c`;
      const { error } = await db.from('calendar_oauth_states').insert({ state, user_id: user.id });
      if (error) throw new Error(error.message);
      return Response.json({ auth_url: authorizationUrl(state, ['openid', 'email', CONTACTS, OTHER_CONTACTS], true) });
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
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seen.has(key) || own.has(key)) continue;
          seen.add(key);
          contacts.push({ name: name || email.split('@')[0], email });
        }
      }

      // Replace the saved list with this one (keeps Google's order via created_date).
      const { error: delError } = await db.from('saved_contacts').delete().eq('user_id', user.id);
      if (delError) throw new Error(delError.message);
      const base = Date.now();
      const rows = contacts.map((c, i) => ({
        user_id: user.id, email_key: c.email.toLowerCase(), email: c.email, name: c.name,
        created_date: new Date(base + i).toISOString(),
      }));
      for (let i = 0; i < rows.length; i += 500) {
        const { error: insError } = await db.from('saved_contacts').insert(rows.slice(i, i + 500));
        if (insError) throw new Error(insError.message);
      }
      return Response.json({ contacts, saved_at: new Date(base).toISOString() });
    }

    if (body.action === 'list') {
      const rows = await savedContacts(db, user.id);
      return Response.json({
        contacts: rows.map((r) => ({ name: r.name, email: r.email })),
        saved_at: rows[0]?.created_date || null,
      });
    }

    if (body.action === 'clear') {
      const { error } = await db.from('saved_contacts').delete().eq('user_id', user.id);
      if (error) throw new Error(error.message);
      return Response.json({ cleared: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[googleContacts]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
});
