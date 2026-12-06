# The "Waldo Contacts" iPhone Shortcut

Safari can't read the iPhone address book, but a Shortcut can. You build this
Shortcut once, share it as an iCloud link, and put the link in
`VITE_IOS_SHORTCUT_URL`. On iPhones, Connections → Import then shows
**Import your iPhone contacts**:

1. **Get the Shortcut** opens the iCloud link, and the person taps *Add Shortcut*.
2. **Sync contacts** asks `contactsShortcut` for a single-use token (valid for
   30 minutes) and opens
   `shortcuts://run-shortcut?name=Waldo%20Contacts&input=text&text=<token>`.
3. The Shortcut reads the contacts, POSTs them with the token to
   `contactsShortcut`, and opens the `return_url` it gets back
   (`/Connections?contacts_imported=N`). There, Waldo shows the picker so the
   person can choose who to add.

The first run shows iOS prompts to allow access to Contacts and to
`auth.waldo.community`. Tapping *Always Allow* means later syncs ask nothing.

## Build it (on an iPhone, Shortcuts app)

The name must be exactly **Waldo Contacts**, because Waldo opens it by name.

| # | Action | Settings |
|---|--------|----------|
| 1 | **Receive** *Text* input from *Nowhere* | (Shortcut details ⓘ → leave "Show in Share Sheet" off.) Choose *If there's no input: Stop and Respond*, with response "Open Waldo → Connections → Import and tap Sync contacts." |
| 2 | **Find Contacts** | *All Contacts*, no filters, no limit. Optional, for speed: *Add Filter* → *Email Address* → *has any value*, if your iOS version offers it. |
| 3 | **Repeat with Each** | Item in *Contacts* |
| 4 | ↳ **Text** | `Repeat Item ▸ Name` + `|` + `Repeat Item ▸ Email Address`. Tap the magic variable *Repeat Item* and choose the *Name* property, type a single `|`, then insert *Repeat Item* again and choose *Email Address*. |
| 5 | **End Repeat** | |
| 6 | **Combine Text** | *Repeat Results*, with *New Lines* |
| 7 | **Get Contents of URL** | URL `https://auth.waldo.community/functions/v1/contactsShortcut`. Method *POST*. Request Body *JSON* with two *Text* fields: `token` = *Shortcut Input*, `contacts` = *Combined Text*. |
| 8 | **Get Dictionary Value** | *Value* for `return_url` in *Contents of URL* |
| 9 | **Open URLs** | *Dictionary Value* |

Then tap the share button → **Copy iCloud Link**, and set it:

- Vercel → Project → Settings → Environment Variables:
  `VITE_IOS_SHORTCUT_URL=https://www.icloud.com/shortcuts/...`
  (all environments). Redeploy, because Vite inlines it at build time.
- `.env.local` for local development, if you want to try it there.

Rebuilding the Shortcut gives a new iCloud link: update the variable.

## What the server accepts

`contactsShortcut` takes `{ token, contacts }` and parses `contacts` with
`supabase/functions/_shared/contactsText.js`:

- `Name|email` lines. A contact with several addresses arrives as one
  `Name|a@x` line followed by lines holding only `b@x`, which is what Shortcuts
  produces, and those addresses keep the name.
- vCards (`BEGIN:VCARD`). So a variant that sends the contacts as a file also works.

Contacts without an email are skipped, because Waldo invites by email. Each
sync replaces the earlier iPhone import (`saved_contacts.source = 'iphone'`).
An address already imported from Google or a file stays as it was. Nobody is
added or emailed until the person ticks them in the picker.

Every response, errors included, carries `return_url`, so the Shortcut always
lands back in Waldo. Errors arrive as `?contacts_error=expired|start|too_big|failed`,
and Connections shows a message.

## Testing without an iPhone

```sql
-- 1. In the Supabase SQL editor: a token for your own user (64 hex characters)
insert into public.contact_import_tokens (token_hash, user_id)
values (encode(sha256(convert_to(repeat('ab', 32), 'utf8')), 'hex'), '<your users.id>');
```

```bash
# 2. Send contacts with it (single use, 30 minutes)
curl -s https://auth.waldo.community/functions/v1/contactsShortcut \
  -H 'Content-Type: application/json' \
  -d '{"token":"'"$(printf 'ab%.0s' {1..32})"'","contacts":"Ada Lovelace|ada@example.com\nBob|bob@example.com"}'
# -> {"imported":2,"return_url":"https://www.waldo.community/Connections?contacts_imported=2"}
```
