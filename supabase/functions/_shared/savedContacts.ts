// Imported contacts (saved_contacts, service role only). Used by
// functions/googleContacts.
//   google, phone: a new import replaces your earlier import from that source
//                  (phone = the address book, synced by the iOS/Android app).
//                  Google is per account: importing work@ replaces only
//                  work@'s contacts (and Google rows saved before accounts
//                  were recorded), so several Google accounts add up.
//   file, android: adds to what you have (android = picked with Chrome's contact picker)
// An email already saved (from any source) is kept as it is.

export type Contact = { name: string; email: string };
export type ContactSource = 'google' | 'file' | 'android' | 'phone';

export const MAX_SAVED = 20000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPLACES = new Set<ContactSource>(['google', 'phone']);

// deno-lint-ignore no-explicit-any
export async function saveContacts(db: any, userId: string, contacts: Contact[], source: ContactSource, ownEmails: string[] = [], account: string | null = null) {
  if (REPLACES.has(source)) {
    let q = db.from('saved_contacts').delete().eq('user_id', userId).eq('source', source);
    if (source === 'google' && account) q = q.or(`account.eq."${account}",account.is.null`);
    const { error } = await q;
    if (error) throw new Error(error.message);
  }
  const now = new Date().toISOString();
  const seen = new Set<string>(ownEmails.filter(Boolean).map((e) => e.toLowerCase()));
  const rows = [];
  for (const c of contacts) {
    const email = String(c?.email || '').trim();
    const key = email.toLowerCase();
    if (!EMAIL.test(email) || seen.has(key)) continue;
    seen.add(key);
    rows.push({ user_id: userId, email_key: key, email, name: String(c.name || '').trim().slice(0, 200) || email.split('@')[0], source, account: source === 'google' ? account : null, created_date: now });
    if (rows.length >= MAX_SAVED) break;
  }
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from('saved_contacts')
      .upsert(rows.slice(i, i + 500), { onConflict: 'user_id,email_key', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return rows.length;
}
