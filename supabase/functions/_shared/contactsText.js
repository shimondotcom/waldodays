// Reads names and email addresses out of contact text. Shared by the browser
// (file upload, src/lib/contactsFile.js) and the iPhone Shortcut endpoint
// (functions/contactsShortcut). Understands:
//   - vCards (BEGIN:VCARD ... FN / N / EMAIL ... END:VCARD), as exported by
//     the iPhone Contacts app, iCloud, Google and Outlook
//   - "Name|email" lines, as sent by the Waldo Contacts Shortcut. A contact
//     with several addresses arrives as "Name|first@x" followed by lines that
//     hold only "second@x": those belong to the line above.
//   - anything else: every email address found, named after its address
// Returns [{ name, email }], one per address, first occurrence wins.

const EMAIL_IN_TEXT = /[a-zA-Z0-9._%+'-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

function unescapeVCard(value) {
  return value.replace(/\\n/gi, ' ').replace(/\\([,;:\\])/g, '$1').trim();
}

export function parseVCards(text) {
  // Unfold continuation lines (RFC 6350: a line starting with a space or tab).
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const out = [];
  let card = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^BEGIN:VCARD$/i.test(line)) { card = { fn: '', n: '', emails: [] }; continue; }
    if (!card) continue;
    if (/^END:VCARD$/i.test(line)) {
      const name = card.fn || card.n;
      for (const email of card.emails) out.push({ name, email });
      card = null;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    // "item1.EMAIL;type=INTERNET" -> "EMAIL"
    const prop = line.slice(0, colon).split(';')[0].replace(/^[^.]*\./, '').toUpperCase();
    const value = line.slice(colon + 1);
    if (prop === 'FN') card.fn = unescapeVCard(value);
    else if (prop === 'N') {
      const [family = '', given = ''] = value.split(';').map(unescapeVCard);
      card.n = [given, family].filter(Boolean).join(' ');
    } else if (prop === 'EMAIL') {
      card.emails.push(...(value.match(EMAIL_IN_TEXT) || []));
    }
  }
  return out;
}

function parseNameLines(text) {
  const out = [];
  let name = '';
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const bar = line.indexOf('|');
    let rest = line;
    if (bar >= 0) {
      name = line.slice(0, bar).trim();
      rest = line.slice(bar + 1);
    }
    for (const email of rest.match(EMAIL_IN_TEXT) || []) out.push({ name, email });
  }
  return out;
}

export function parseContactsText(text) {
  const str = String(text || '');
  const found = /BEGIN:VCARD/i.test(str)
    ? parseVCards(str)
    : str.includes('|')
      ? parseNameLines(str)
      : (str.match(EMAIL_IN_TEXT) || []).map((email) => ({ name: '', email }));

  const seen = new Set();
  const contacts = [];
  for (const c of found) {
    const email = c.email.trim();
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    contacts.push({ name: c.name || email.split('@')[0], email });
  }
  return contacts;
}
