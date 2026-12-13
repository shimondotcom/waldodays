# Waldo

React + Vite frontend (`src/`), Supabase backend (`supabase/`): Postgres with row level
security, Auth, Storage, Edge Functions (Deno) and pg_cron jobs. Hosted on Vercel.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL and anon/publishable key
npm run dev
```

## Layout

- `src/api/waldoClient.js` – Supabase client exposing `waldo.entities`, `waldo.auth`,
  `waldo.functions.invoke`, `waldo.integrations.Core.UploadFile`.
- `supabase/migrations/` – schema, access rules, storage bucket, scheduled jobs.
- `supabase/functions/<name>/index.ts` – edge functions; shared code in `supabase/functions/_shared/`.
- `supabase/functions/_shared/emailLayout.js` – email design (layout and building blocks);
  `emailTemplates.js` – the wording of every email. `node scripts/preview-emails.mjs` renders
  them all into `.email-previews/`. The four admin-editable templates live in the
  `email_templates` table; after changing their defaults run `node scripts/email-templates-sql.mjs`
  to regenerate the migration that updates the table.
- `scripts/migrate/` – one-time Base44 export/import tools.

Moving off Base44: see [MIGRATION.md](MIGRATION.md).

## Proximity (weekly city guide + newsletter)

`/proximity` is a free, AI-curated "things to do this week" guide per city, with a
Thursday-morning newsletter that funnels readers to Waldo sign-up.

- **Writing**: `supabase/functions/_shared/proximity.ts`. Claude (web search + web fetch)
  researches the coming week and returns picks through a strict `publish_guide` tool. Before
  saving, every pick is checked: its source domain must have appeared in the research results,
  dead links are dropped, and dated picks must fall inside the week.
- **Schedule** (`supabase/migrations/20261201000001_proximity.sql`): issues are keyed by Thursday
  and the next issue opens Wednesday 00:00 UTC. The `proximity-generate` job (every 10 min) writes
  missing issues for featured cities, cities with subscribers, and cities looked up in the last 30
  days. `proximity-send` (hourly) emails each city at 8am local time on Thursday.
- **Cities**: a fixed list (`proximity_cities`; `featured = true` gets a guide every week). Visitors
  can't create cities: "Don't see your city?" records a request in `proximity_city_requests`
  (optionally with an email). See the most-requested ones with
  `select min(label), count(*), count(email) from proximity_city_requests group by city_key order by 2 desc;`
  and launch one by inserting it into `proximity_cities` with `featured = true`.
- **Sign-up**: city picker + email on `/proximity`, on every city page and on the homepage
  (`src/components/proximity/NewsletterSignup.jsx`), with double opt-in.
- **SEO**: `api/proximity.js` (Vercel function) serves `/proximity`, `/proximity/<city>` and past
  issues `/proximity/<city>/<date>` with the guide in the HTML, meta tags and Event JSON-LD;
  `api/sitemap.js` serves `/sitemap.xml` (city guides, past issues, `/proximity/about`) and `api/llms.js`
  serves `/llms.txt` for AI assistants. Each current guide gets "quick answers" (`guideAnswers()` in
  `proximityShared.js`, also published as FAQPage data). Markup is shared with React via `src/proximity/render.js`.
- **Setup**: apply the migration, `supabase secrets set ANTHROPIC_API_KEY=...`, deploy the
  `proximity*` functions. Optional secrets: `PROXIMITY_MODEL` (default `claude-opus-5-5`),
  `PROXIMITY_EFFORT` (default `medium`), `PROXIMITY_TIME_BUDGET_MS` (default 330000; keep it under
  your plan's edge function wall-clock limit). To rewrite an issue by hand:
  `select public.waldo_call_function('proximityGenerate', '{"slug":"tel-aviv","force":true}');`

## Google Calendar sync

Google Calendar is optional. New accounts are made with email (a sign-up link from `supabase.auth.signInWithOtp`; the profile is created by `waldo_link_auth_user` once the address is confirmed) or with "Sign up with Google" (`googleCalendarConnect` `signin_start`/`signin_finish`), which asks only for name, email and photo, as a one-off grant with no refresh token. Ticking "Also find my trips in Google Calendar" on the sign-up page (`calendar: true`) asks for the calendar in the same step. Otherwise it's connected later from the journal's calendar card (`start`/`finish`). If a Google sign-in comes back with calendar access, the calendar is connected; if not, an existing connection is left alone. New accounts land on `/Updates`. Once connected, Waldo adds your trips by itself. The trip emails
that already exist then go out on arrival day (`checkDailyArrivals`), as for trips added by hand.

- **Finding where you were**: `supabase/functions/_shared/calendarTrips.js`, with no I/O, tested
  by `node scripts/test-calendar-trips.mjs`. It recognises flights ("Flight to London (BA 286)" from
  Gmail, "TP 1234 SFO to LIS" from TripIt), hotel stays ("Stay at ..." with an address), "Trip to X"
  titles, multi-day events with a location, and meetings with a physical address (video links,
  phone numbers and rooms are ignored, as are invites you never answered). Each day goes to its
  strongest signal: flights, hotels and trips beat meetings, meetings beat "still there since my
  last flight", and on a tie the later one wins (the evening meeting is where you sleep). Days in one
  city join across up to 2 empty days (7 at home). Only places you sleep are emailed, and each
  stay records why (`why`, counted in `last_summary`): `hotel`, `flight`, `trip` (a trip event of
  2+ days), `nights abroad` (meetings abroad on 2+ days), or `evening and next morning` (in your own
  country: your last event of a day, from 17:00, and your first of the next, before 11:00, are both
  there). Anything else is a `day visit` or `home`: saved for your day counts, never emailed.
- **Syncing**: `_shared/googleCalendar.ts` reads your own calendars plus subscribed ones named like
  travel (a TripIt feed), a year back and a year ahead, geocodes places with Mapbox (biased towards
  your home, cached in `geocode_cache` by SHA-256 of the query, at most 400 new lookups a sync) and
  saves stays as `location_events` with `source = 'google_calendar'`. Days covered by trips you
  added or edited yourself are never touched; the calendar fills around them. Trips you deleted are
  remembered in `calendar_dismissals`. Past trips fill in the journal and day counts but are never
  emailed. Each sync's counts are kept in `calendar_connections.last_summary`.
- **Sharing**: each connection has `auto_share`. Off means found trips are added as private with
  `needs_review` and wait on the Journal page for Share or "Not this one".
- **Functions**: `googleCalendarConnect` (OAuth start/finish; Google returns to `/google/callback`),
  `googleCalendar` (status, sync now, settings, disconnect), `syncGoogleCalendars` (cron, every
  2 hours at :17). Tokens live in `calendar_connections`, which only the service role can read.
- **Setup**:
  1. Google Cloud console: create a project, enable the **Google Calendar API**, set up the OAuth
     consent screen (External; scopes `openid`, `email`, `calendar.events.readonly`,
     `calendar.calendarlist.readonly`) and create an OAuth client of type "Web application" with
     the redirect URIs `https://www.waldo.community/google/callback` (the live site runs on www,
     and `SITE_URL` points there), `https://waldo.community/google/callback` and
     `http://localhost:5173/google/callback` for development. Google needs an exact match.
  2. Publish the consent screen to **In production**. In "Testing" Google expires refresh tokens
     after 7 days. Until Google verifies the app (calendar scopes are "sensitive"), people see an
     "unverified app" warning and at most 100 people can connect; verification needs the privacy
     policy, a demo video and a few weeks.
  3. `supabase secrets set GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=...` (`MAPBOX_ACCESS_TOKEN` is
     already set). Optional: `GOOGLE_CALENDAR_REDIRECT_URL`.
  4. Apply the migration `20261205000001_google_calendar.sql`, then deploy `googleCalendarConnect`,
     `googleCalendar`, `syncGoogleCalendars` and `checkEndingTrips`.
  Until the secrets are set, the Journal page doesn't show the calendar card.

## Google Contacts import

Connections → Import → Google Contacts sends you to Google for one-off, read-only access to your
contacts (`contacts.readonly`) and the people you've emailed (`contacts.other.readonly`), using the
same OAuth client and `/google/callback` redirect as the calendar. `googleContacts` (`start`/`finish`)
reads them with the People API without storing the token.

Import and adding are two steps. **Import** (`ContactImport.jsx`) only saves names and emails in
`saved_contacts` (service role only): from Google (`finish`) or an uploaded file (`save`; adds to what's there). Nobody is added or emailed.
Google is per account: each row records the Google address it came from (`account`), so someone can
import a work and a personal account and both lists add up. Importing an account again replaces only
that account's contacts; the Import dialog lists each account with its own refresh (`start` with
`account`, which preselects it in Google's chooser) and remove (`clear` with `google_account`). A
person in two accounts is saved once, under the first account imported.
**Add from contacts** (`ContactPicker.jsx`, on the Connections toolbar once something is imported)
lists them (`list`); people you tick go through `inviteUser`, and people already in your connections
show as "Added". "Remove imported contacts from Waldo" (`clear`) deletes the list.

- **Setup** (once, in the same Google Cloud project as the calendar): enable the **People API** and
  add both contacts scopes to the OAuth consent screen. Apply the migrations
  `20261206000008_saved_contacts.sql`, `20261206000009_saved_contacts_files.sql` and `20261206000022_google_contact_accounts.sql`, then deploy `googleContacts` and `updateProfile`.

### From a phone

- **iOS/Android app** (Capacitor, [docs/native-app.md](docs/native-app.md)): **Sync phone contacts**
  reads the whole address book after one "Allow", and re-syncs when the app opens (at most every
  12 hours): `src/lib/deviceContacts.js` → `googleContacts` `sync_phone` (source `phone`; each sync
  replaces the previous one).
- **Android in Chrome**: Import → **Choose from this phone** uses the browser's Contact Picker
  (`navigator.contacts.select`), saved through `save` with `source: 'android'`. Shown only where the API exists.
- `.vcf` uploads are parsed by `_shared/contactsText.js`, which keeps names.
- **Contact autofill**: the add-person forms use `autocomplete` names (`name`/`given-name`,
  `family-name`, `email`, `tel`), so browsers can fill them from a contact. Don't set them to `off`.
- **Setup**: apply `20261206000016_phone_contacts.sql` and `20261206000017_phone_contacts_app.sql`, deploy `googleContacts`.

## Photo updates

`/Updates` lets someone share "what happened this week": up to 10 photos and a caption, emailed
to everyone in their connections or to people they pick. Trips and the calendar are unchanged.
It is the lead feature on the homepage and the first tab in the app ("Post"); until someone sends
their first update, the Location page shows a "Share your week" card (`ShareYourWeekCard.jsx`).

- **Data**: `posts` (`20261203000001_photo_updates.sql`). The browser can read and delete its own
  posts; only `sendPhotoUpdate` (service role) creates them.
- **Sending**: `functions/sendPhotoUpdate` checks the photos are the user's own uploads, caps it at
  5 updates a day, then sends in the background through `sendPhotoUpdate()` in
  `_shared/updates.ts` (the same path as trip updates). Photos are resized to JPEG in the browser
  before upload so every mail app can show them. Photo updates skip the daily/weekly digest (that
  only summarises trips), so everyone picked gets them straight away.
- **Send to more people**: `functions/addPhotoUpdateRecipients` (`list` / `send`) sends an update
  that already went out to people who haven't had it, such as people added since. Anyone with a
  sent, delivered, delayed or complained delivery for that post is never sent it again; failed or
  bounced ones can be retried. New sends join the post's delivery report.
- **Spam safeguard**: `_shared/sendingHealth.ts`. After every bounce or spam report, `resendWebhook`
  checks the sender's last 30 days. 3 spam reports (or 2 that are at least 5% of what they sent), or
  8 hard bounces that are at least 10% of what they sent, pause their sending
  (`users.sending_paused_at`, `20261206000014_sending_pause.sql`). `deliver()` re-checks every 20
  emails, so a pause stops a big send part-way; the rest are recorded as skipped and can be sent later
  with "Send to more people". The sender and admins are emailed; admins resume from the admin
  dashboard (`waldo_resume_sending`). The Post tab explains the pause, and paused users get no Sunday reminder.
- **Seen**: opens come from Resend's open tracking (on for waldo.community) through `resendWebhook`.
- **Email**: `photoUpdateEmail()` in `_shared/emailTemplates.js` (built in code, not an editable template).
- **Delivery**: rows in `deliveries` with `post_id` set instead of `location_event_id`;
  `getDeliveryReport` and `nudgeUnread` take `{ postId }`.
- **Deploy**: apply the migration, then deploy `sendPhotoUpdate`, `getDeliveryReport`, `nudgeUnread`,
  `checkDailyArrivals` and `sendLocationNotifications` (the last four share the changed `updates.ts`).
- **Deleting** (`20261212000002_delete_updates.sql`): the Delete button on your own update calls
  `waldo_delete_post`, which sets `posts.deleted_at` and drops its group links. Deleted updates are
  hidden everywhere (`posts_select`, `waldo_feed`, `getDeliveryReport`, `nudgeUnread`,
  `addPhotoUpdateRecipients`, `sendWeeklyReminders`) but still count toward `sendPhotoUpdate`'s daily
  limit. Emails already sent can't be recalled. Deploy: apply the migration, then deploy those four
  functions.

## Groups

Communities (a class, a team, a club) whose members share updates with each other without adding
each other one by one. Connections → **Groups** (`/Groups`) lists your groups, finds public ones and
creates new ones; each group has a page at `/g/<slug>` that works signed out, so its link can be sent
to anyone. Old links from the previous app (`/group-invite?groupId=<id>`) redirect there.

- **Data** (`20261208000001_groups.sql`): `groups`, `group_members` (role `admin`/`member`, status
  `active`/`requested`/`blocked`, `share_location`), `group_invites` (email invites) and `post_groups`.
  The browser never reads these tables: everything goes through `waldo_group_*` functions that check
  who's asking (`src/lib/groups.js` wraps them).
- **Settings**: `visibility` is `public` (in group search) or `unlisted` (link only); `join_policy` is
  `open` (anyone with the link joins) or `request` (admins approve). The invite link
  (`/g/<slug>?invite=<invite_code>`, resettable) and emailed invites let people straight in, so
  "invite only" is unlisted + request. Admins edit the group and its icon, approve or decline requests,
  remove or block members, make other admins and delete the group. The last admin can't leave while
  others are in it; deleting an account hands their groups to the longest-standing member.
- **Updates**: the composer can post an update in any of your groups, with or without emailing your
  people. Group posts aren't emailed to members; they show in members' Updates (`waldo_feed` returns
  each post's groups, which the card shows with the group's icon) and on the group page. Updates has a
  chip per group to see only that group. The poster or an admin can take a post off a group.
- **Map**: each member chooses per group whether fellow members see them (`share_location`, off by
  default). `waldo_group_locations()` gives the city of their current public trip, else their home
  city, never coordinates finer than that. On `/map`, connections have a green ring and group-mates a
  cyan one, with a filter for All / Connections / Groups / one group.
- **Emails** (`functions/groupNotify`): email invites (25 at a time, 200 per group a day, skipping
  members, people invited in the last week and suppressed addresses), "X asked to join" to admins
  (once per request) and "You're in" after approval (once).
- **Deploy**: apply the migration, then deploy `groupNotify`, `sendPhotoUpdate`, `getFriendsLocations`
  and `updateProfile`.

## Weekly reminder

On Sunday evening Waldo emails each user "How was your week?" with a link to share an update
(`weeklyReminderEmail()` in `_shared/emailTemplates.js`; people with nobody added yet get an "Add your
people" variant).

- **When**: `sendWeeklyReminders` runs hourly at :23 (job `waldo-weekly-reminder`) and emails people whose
  local time is Sunday 18:00-18:59. The app saves each user's time zone from the browser (`Layout.jsx`);
  anyone without one has never opened the app (unfinished or bot sign-ups, old imported accounts) and is skipped.
- **Skipped**: people who turned it off (`users.weekly_reminder`, Profile → Emails or the one-click link),
  who shared an update in the last 6 days, or who got one in the last 5 (`users.weekly_reminder_sent_at`).
- **Unsubscribe**: `/Unsubscribe?type=reminder&u=<id>&t=<token>` calls `unsubscribeReminder`; the token is an
  HMAC of the user id (`_shared/reminderToken.ts`), so nothing extra is stored.
- **Testing**: `select public.waldo_call_function('sendWeeklyReminders', '{"dryRun":true}');` lists who would
  get it this hour; `'{"userId":"<users.id>","force":true}'` sends one now.
- **Deploy**: apply `20261206000013_weekly_reminder.sql`, then deploy `sendWeeklyReminders`,
  `unsubscribeReminder`, and `sendPhotoUpdate`/`nudgeUnread` (they share the changed photo email).

## "Where are you?"

Ask someone where they are, once. They get an email (`where_are_you_request`, editable in Admin → Email
templates), pick their city on `/friend-location` (the browser can suggest it) and say how long they're
there: just today, a few days, about a week, about a month, or "I live here". It replaces "Request Home
Base", which only asked where people live.

- **One answer, not tracking**: each email holds a one-time link (`connections.home_base_request_token`,
  cleared when used). Nothing updates afterwards; to know again, ask again.
- **Stored on the connection**: a stay goes in `here_*` with an end time (`here_until`); "I live here" goes in
  `home_*` as before. `_shared/whereAreYou.js` decides what to show: a stay while it lasts, then where they
  live if known, else nothing. On the map and the People list a stay comes first, then a trip the person
  shares on Waldo, then where they live.
- **Functions**: `requestFriendLocation` sends the email, `submitFriendLocation` saves the answer (older links
  with no `stay` count as "I live here"), `getConnectionsWithStatus` and `getFriendsLocations` read it.
- **Deploy**: apply `20261209000001_where_are_you.sql`, then deploy `requestFriendLocation`,
  `submitFriendLocation`, `getConnectionsWithStatus` and `getFriendsLocations`.

## Bot protection and growth numbers

Bots fill in sign-up forms with other people's addresses ("subscription bombing"), which makes Waldo
email strangers. Both public forms (account sign-up on `/login`, Proximity sign-up) have a hidden
honeypot field and a Cloudflare Turnstile check (`src/components/Turnstile.jsx`,
`supabase/functions/_shared/turnstile.ts`). Turnstile does nothing until it has keys:

1. Cloudflare dashboard → Turnstile → add a widget for `waldo.community` and `www.waldo.community`
   (mode: Managed).
2. Vercel → project env: `VITE_TURNSTILE_SITE_KEY=<site key>`, then redeploy.
3. `supabase secrets set TURNSTILE_SECRET_KEY=<secret key>` (Proximity sign-up checks it server-side).
4. Only after step 2 is live: Supabase → Authentication → Attack Protection → turn on CAPTCHA,
   provider Turnstile, same secret key. From then on every email sign-up, password sign-in, magic
   link and password reset needs a token, which `Login.jsx` sends.

The admin dashboard's **Growth** panel reads `public.waldo_admin_growth(days)`
(`20261206000021_admin_growth.sql`, admins only): the sign-up funnel, the update loop (sent →
delivered → opened → recipients who joined), network, Proximity and per-sender numbers. Links in
emails carry `utm_source=email&utm_medium=email&utm_campaign=<kind>` (`tagLinks()` in
`_shared/email.js`), which Vercel Web Analytics (`<Analytics />` in `src/main.jsx`) breaks down once
it's enabled in the Vercel project's Analytics tab.

## Delivery tracking

Every trip and photo update is recorded per person in `deliveries` (`supabase/functions/_shared/updates.ts`,
used by `checkDailyArrivals`, `sendLocationNotifications` and `nudgeUnread`). Updates go out as
"<name> via Waldo" with reply-to set to the poster.

- **Resend webhook** (`resendWebhook`): Resend dashboard → Webhooks → add
  `https://<project-ref>.supabase.co/functions/v1/resendWebhook` with the events `email.sent`,
  `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.failed`,
  `email.opened`, `email.clicked`, then `supabase secrets set RESEND_WEBHOOK_SECRET=whsec_...`.
  Turn on open tracking for the sending domain in Resend, or "seen" stays at zero.
- A hard bounce or spam report sets `connections.email_status`, and that address is skipped until
  the owner edits it.
- `getDeliveryReport` filters by plan: Free sees how many people got it plus any problems; Plus sees
  delivered/seen per person and can nudge once (`nudgeUnread`, 12 hours to 14 days after sending).

## Billing

**Freemium.** Prices, trial length, limits and feature lists live in
`supabase/functions/_shared/plans.js`.

- **Free:** photo updates, Google Calendar sync and arrival emails to up to 50 people. This is the growth loop:
  every arrival email introduces Waldo.
- **Waldo Plus**, $49/year or $6/month: days per country and US state (visas, tax), up to 500
  people, the delivery report and nudges, and the embed. It starts with a 14-day trial (card up front,
  charged when it ends unless cancelled, one per account). In the database a Plus user has
  `users.plan = 'plus'`.
- **Waldo Pro**: everything in Plus, plus your own domain (see
  [Your own domain](#your-own-domain-waldo-pro)). `users.plan = 'pro'`. Sold in sending volumes, picked with
  a slider on the pricing page (`PRO_VOLUMES` in `plans.js`; stored as `users.pro_monthly_emails`):

  | Emails / month | People ceiling | Monthly | Yearly |
  | ---: | ---: | ---: | ---: |
  | 2,500 | 500 | $15 | $144 |
  | 10,000 | 2,500 | $49 | $470 |
  | 25,000 | 6,000 | $99 | $950 |
  | 50,000 | 12,000 | $199 | $1,910 |
  | 100,000 | 25,000 | $349 | $3,350 |

  Cost basis: Resend is $0.35–0.90 per 1,000 emails (the $0.90 overage on entry plans is the worst
  case), plus photo egress when emails are opened, so we budget $1 per 1,000. That's 70–85% gross margin
  at the worst case and about 90% at Resend's volume rates. Update emails (updates, nudges, resends) are
  counted per calendar month from `deliveries` (`_shared/emailQuota.ts`); past the quota the rest are
  recorded as skipped and can be sent later with "Send to more people". Free and Plus have no monthly
  cap: their people limits bound them. Nothing is capped while billing is off. Moving to Pro or between
  volumes switches the existing subscription in place (prorated) in `createCheckoutSession`.
  The whole Resend account has one monthly allowance (50,000 today), so move Resend up a plan before Pro
  members' volumes add up to it.

The 50-person limit is enforced when adding people (trigger in `20261210000001_free_limit_50.sql`) and when
sending: on Free, updates go to the first 50 people added (`_shared/updates.ts`), so an ended
subscription doesn't keep a big list going. The 500-person ceiling applies to everyone.

**Billing is off during the beta.** `BILLING_ENABLED = false` in `plans.js`: everyone gets every
feature at no charge and checkout is closed. The site says "free while in beta". To launch: finish
the Stripe setup below, set `BILLING_ENABLED = true`, and add a migration that turns on the database
side:

```sql
create or replace function public.waldo_billing_enabled() returns boolean language sql immutable as $$ select true $$;
```

Email beta members before flipping it: from then on, day counts and lists over 50 people need Plus.

Setup in Stripe (do it in test mode first, then again with live keys):
1. Create the products and prices, and the webhook endpoint:
   ```bash
   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs \
     --webhook https://<project-ref>.supabase.co/functions/v1/stripeWebhook
   ```
   This makes "Waldo Plus" (lookup keys `waldo_plus_month` / `waldo_plus_year`) and "Waldo Pro" (one
   monthly and one yearly price per volume, `waldo_pro_<emails>_<month|year>`) from the prices in
   `plans.js`, and a webhook for `checkout.session.completed` and
   `customer.subscription.created/updated/deleted`. It prints the webhook's signing secret once. Run it
   again after changing a price: it moves the lookup key to a new price. Live keys need `--live`. No trial
   on the prices themselves: checkout adds it. (`STRIPE_PRICE_PLUS_MONTHLY` / `_YEARLY` still work as
   overrides if you'd rather set price IDs by hand.)
2. Settings → Billing → Customer portal: turn it on (cancel, switch plan, update card). Test mode and
   live mode each need it saved once.
3. Set the secrets (never commit them):
   ```bash
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_...
   ```
4. Deploy `createCheckoutSession`, `createBillingPortalSession` and `stripeWebhook`.

**Testing before launch.** While billing is off, checkout stays closed to everyone except admins
(`users.role = 'admin'`), and only when `STRIPE_SECRET_KEY` is a test key. An admin sees "Test Plus
checkout" and "Test Pro checkout" under Profile → Plan & billing. Pay with `4242 4242 4242 4242` (any
future date, any CVC); back on the profile the plan should show "Waldo Plus · trial" within a few seconds,
and `select plan, plan_status, stripe_subscription_id from users where role = 'admin';` should show
`plus` / `trialing`. Then check "Manage billing" (portal) and cancel there: the webhook turns the plan
back to `free` when the subscription ends (Stripe's test clocks fast-forward that). `node
scripts/test-stripe.mjs` checks the signature check, price lookup and customer handling offline.

**Going live.** Run `stripe-setup.mjs --live` with the live key (and live webhook), set the live secrets,
then turn billing on as above. Test-mode customer and subscription IDs stored on admin accounts are
replaced automatically on the next checkout (a test-mode subscription doesn't use up the live trial).

`users.plan` is written only by `stripeWebhook` (users can't update it). To give someone Plus by
hand: `update users set plan = 'plus' where email = '...';` (or `'pro'`). `stripeWebhook` tells Plus
from Pro, and the Pro volume, by the price's lookup key (`tierOfSubscription()` in `_shared/stripe.ts`).

## Your own domain (Waldo Pro)

> **Switched off for now.** `PRO_ENABLED = false` in `supabase/functions/_shared/plans.js` hides Pro from
> pricing and the profile, refuses Pro at checkout, and sends every email as "<name> via Waldo". The
> `waldo-custom-domains` check job is unscheduled (`20261213000002_custom_domains_off.sql`). To bring it
> back: set `PRO_ENABLED = true`, redeploy the functions, and reschedule the job.

A Pro member connects one hostname they own, e.g. `updates.mayacohen.com`, from Profile → **Your own
domain** (`src/components/billing/CustomDomainCard.jsx`). It does two jobs:

- **Email**: trip and photo updates, nudges, invites and "Where are you?" requests go out from
  `hello@updates.mayacohen.com` (the part before the @ is theirs to pick), From "Maya Cohen" rather than
  "Maya Cohen via Waldo". The email is headed with their name instead of Waldo's logo, and the footer
  carries a **Powered by Waldo** badge linking to waldo.community. Replies still go to their own address.
  `senderFor(owner)` in `_shared/customDomains.ts` decides this per send and falls back to Waldo's
  address whenever the domain isn't verified or the person is no longer on Pro. Digests, reminders,
  group emails and Waldo's own emails are unchanged.
- **Web**: the domain is added to the Vercel project, so it serves the same app. On a host that isn't
  Waldo's (`src/lib/customDomain.js`), the app becomes that person's small site
  (`src/components/CustomDomainSite.jsx`): their public page at `/`, plus the pages their emails link
  to (`/friend-location`, `/Unsubscribe`, `/follow/confirm`, `/u/...`), with a "Powered by Waldo"
  badge. Every other path goes to the same path on waldo.community. The host is looked up with
  `waldo_custom_domain_site(host)`, which only answers for live domains of Pro members.

Only subdomains are accepted, so the person's main website and email on the apex keep working. Resend's
records sit under the subdomain (`send.updates`, `resend._domainkey.updates`) and Vercel's is a CNAME on
it, so all of them can live together. The card lists every record with copy buttons and re-checks
while it's open; `checkCustomDomains` (cron, every 10 minutes) re-checks domains still being set up
for 14 days and live ones daily, and emails the owner once when a domain is fully live. A domain
someone claimed but never verified is released to another account after 3 days.

- **Data**: `custom_domains` (`20261211000001_custom_domains.sql`), service role only; also adds
  `'pro'` to `users.plan`, `users.pro_monthly_emails`, and the people ceiling per Pro volume
  (`waldo_pro_people_limit()`).
- **Functions**: `customDomain` (`status` / `connect` / `check` / `from` / `remove`; every answer
  includes this month's email `usage`, shown on the card) and
  `checkCustomDomains` (internal).
- **Setup**:
  1. Make a Vercel access token that can manage the `waldo` project's domains, then
     `supabase secrets set VERCEL_TOKEN=... VERCEL_PROJECT_ID=prj_22m1AcMPlaEN3vlH1EVIEshiLeif VERCEL_TEAM_ID=team_Gi7xjYuoLaePyGTiW8BX8z92`.
     Also set `RESEND_DOMAINS_API_KEY` to a **full-access** Resend key (managing domains needs it; the
     sending-only `RESEND_API_KEY` keeps sending mail). Optional: `RESEND_DOMAIN_REGION` (default `us-east-1`).
  2. Apply the migration, then deploy `customDomain`, `checkCustomDomains`, `createCheckoutSession`,
     `stripeWebhook`, `inviteUser`, `requestFriendLocation`, `sendPhotoUpdate`, `addPhotoUpdateRecipients`,
     `nudgeUnread`, `checkDailyArrivals` and `sendLocationNotifications` (the last five share `_shared/updates.ts`).
  3. Plan limits: each member's domain is one domain in Resend and one on the Vercel project, so
     check both plans' domain limits as Pro grows.
  Until `VERCEL_TOKEN` and `VERCEL_PROJECT_ID` are set, the card says custom domains aren't switched on yet.
