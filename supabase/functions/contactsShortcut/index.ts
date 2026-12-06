// iPhone contacts, through the "Waldo Contacts" Shortcut (docs/ios-contacts-shortcut.md).
// A web page can't read the iPhone address book, but a Shortcut can: Waldo
// opens it with a single-use token, it sends the contacts here, and then it
// opens Waldo again on Connections, where the picker shows them.
//   signed in:  { action: 'token' }      -> { token, run_url }  (token valid 30 minutes, once)
//   Shortcut:   { token, contacts }      -> { imported, return_url }
// `contacts` is text: "Name|email" lines (what the Shortcut builds) or vCards.
// Like a Google import, a new iPhone import replaces the earlier iPhone one.
// The Shortcut opens `return_url` whatever happens, so errors carry one too.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';
import { parseContactsText } from '../_shared/contactsText.js';
import { saveContacts } from '../_shared/savedContacts.ts';

const SHORTCUT_NAME = 'Waldo Contacts';
const TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_TEXT = 5 * 1024 * 1024;

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const backToWaldo = (params: Record<string, string>) => `${SITE_URL}/Connections?${new URLSearchParams(params)}`;

serve(async (req) => {
  try {
    const db = getServiceClient();
    const body = await req.json().catch(() => ({}));

    if (body.action === 'token') {
      const user = await createClientFromRequest(req).auth.me();
      if (!user) return Response.json({ error: 'Please sign in to Waldo first.' }, { status: 401 });
      await db.from('contact_import_tokens').delete().lt('created_date', new Date(Date.now() - TOKEN_TTL_MS).toISOString());
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const { error } = await db.from('contact_import_tokens').insert({ token_hash: await sha256(token), user_id: user.id });
      if (error) throw new Error(error.message);
      const run_url = `shortcuts://run-shortcut?${new URLSearchParams({ name: SHORTCUT_NAME, input: 'text', text: token })}`;
      return Response.json({ token, run_url });
    }

    // From the Shortcut: no session, the token says who it is.
    const token = String(body.token || '').trim();
    if (!/^[0-9a-f]{64}$/.test(token)) {
      return Response.json({ error: 'Open Waldo and tap "Sync iPhone contacts" to run this.', return_url: backToWaldo({ contacts_error: 'start' }) }, { status: 400 });
    }
    const hash = await sha256(token);
    const { data: row } = await db.from('contact_import_tokens').select('*').eq('token_hash', hash).maybeSingle();
    await db.from('contact_import_tokens').delete().eq('token_hash', hash);
    if (!row || Date.now() - Date.parse(row.created_date) > TOKEN_TTL_MS) {
      return Response.json({ error: 'This link has expired. Tap "Sync iPhone contacts" in Waldo again.', return_url: backToWaldo({ contacts_error: 'expired' }) }, { status: 400 });
    }

    const text = String(body.contacts ?? '');
    if (text.length > MAX_TEXT) {
      return Response.json({ error: 'That\'s too many contacts to send at once.', return_url: backToWaldo({ contacts_error: 'too_big' }) }, { status: 413 });
    }
    const { data: user } = await db.from('users').select('id, email').eq('id', row.user_id).maybeSingle();
    if (!user) return Response.json({ error: 'Waldo account not found.', return_url: backToWaldo({ contacts_error: 'start' }) }, { status: 404 });

    const imported = await saveContacts(db, user.id, parseContactsText(text), 'iphone', [user.email]);
    return Response.json({ imported, return_url: backToWaldo({ contacts_imported: String(imported) }) });
  } catch (error) {
    console.error('[contactsShortcut]', (error as Error).message);
    return Response.json({ error: (error as Error).message, return_url: backToWaldo({ contacts_error: 'failed' }) }, { status: 500 });
  }
});
