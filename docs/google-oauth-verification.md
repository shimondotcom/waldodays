# Google OAuth verification: calendar.events.readonly

What to submit so Google approves Waldo's sensitive Calendar scope, and what to check first.
Google Cloud project **waldo**, OAuth client **Waldo Calendar** (`400796255843-u43n9rsgdf7mg90mbpgpar4u6nfhr949`).

Sensitive-scope review usually takes 3–5 business days once Google has everything; a reply asking for
changes restarts the clock. Calendar read-only is *sensitive*, not *restricted*, so **no security
assessment (CASA) is needed**.

## 1. Before you submit

Google Auth Platform → **Branding**:

| Field | Value |
| --- | --- |
| App name | `Waldo` (must match the name on the homepage) |
| User support email | an address you read |
| App logo | optional; skip it unless you want it (adding one also needs approval) |
| Application home page | `https://waldo.community` |
| Privacy policy | `https://waldo.community/privacy` |
| Terms of service | `https://waldo.community/terms` |
| Authorized domains | `waldo.community` |
| Developer contact | an address you read |

- [ ] **Verify `waldo.community` in Google Search Console** with the same Google account that owns the
      Cloud project (DNS TXT record). Verification fails without this, and it's the most common blocker.
- [ ] The privacy policy describes the Calendar scopes as required, says what is read and what is kept,
      and has the Limited Use statement. Updated in this branch; **it must be live before you submit**.
- [ ] Homepage explains what Waldo does with the calendar and links to the privacy policy (it does).
- [ ] Data Access lists exactly: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`,
      `.../auth/calendar.calendarlist.readonly`, `.../auth/calendar.events.readonly`. Nothing else.
- [ ] Optional cleanup: the **Waldo Supabase** client is left over from the old Supabase Google sign-in,
      which the app no longer uses. Once sign-up with Google has worked once, you can delete it.

## 2. "How will the scopes be used?"

Paste into Data Access → the justification box for `calendar.events.readonly`:

> Waldo (waldo.community) is a travel journal that tells the people a user chooses which city they are in.
> Instead of asking users to post every trip by hand, Waldo reads their Google Calendar to find where they
> will be: flight events, hotel stays, trips the user has blocked out, and the locations of events they
> attend.
>
> We use calendar.events.readonly to list the user's events from about a year back to a year ahead and
> read each event's start and end time, location, and title (for example "Flight to London (BA 286)" or
> "Stay at Hotel X"). From these Waldo works out which city the user is in on each day. Event locations are
> sent to Mapbox only to look up the city. Waldo stores only the resulting cities and dates in the user's
> journal; event titles, descriptions, addresses and attendees are read for this purpose but never stored
> or shown to anyone. On the day the user arrives in a new city, Waldo emails the people they chose
> (city and dates only). Waldo re-reads the calendar about every two hours so new and changed trips are
> picked up.
>
> A narrower scope is not enough: the free/busy scope returns only busy time ranges, without event
> locations or titles, so Waldo could not tell where the user is. We need read access to events, but never
> write access: Waldo does not create, change or delete calendar events.
>
> calendar.calendarlist.readonly (non-sensitive) is used to find which calendars to read: the user's own
> calendars plus subscribed travel calendars such as a TripIt feed.
>
> Google user data is not used for advertising, not sold, and not used to train AI or ML models. Users can
> disconnect at any time in Settings, which revokes the token and deletes it. Waldo's use of information
> received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use
> requirements.

## 3. Demo video

Upload to YouTube as **Unlisted**, 2–4 minutes, in English, and paste the link into Data Access.

**Setup (5 minutes, once):**
1. Use a Google account that has never signed in to Waldo (a fresh Gmail is easiest).
2. In that account's Google Calendar: Settings → Import & export → Import → choose
   [`demo-calendar.ics`](demo-calendar.ics) → Import. It adds a flight to Lisbon, a hotel stay there,
   a flight and trip to Berlin with a lunch, and a flight home, all in January 2027. Waldo turns them into
   Lisbon 11–15 Jan and Berlin 15–19 Jan (checked against the trip detection code).
3. Use a clean browser window (Chrome guest profile) signed in to that account only, at 100% zoom.
4. Record the window with the address bar visible: on a Mac press **Cmd+Shift+5** → "Record Selected
   Portion". Loom works too. 1080p is plenty.

Record the whole browser window with the **address bar visible** throughout.

1. **Homepage** (10 s): open `https://waldo.community`, scroll briefly, point at the Privacy Policy link.
2. **Sign up** (40 s): click *Sign up with Google*. On Google's consent screen:
   - pause so the **app name "Waldo"** is readable;
   - click into the address bar and show the URL contains
     `client_id=400796255843-u43n9rsgdf7mg90mbpgpar4u6nfhr949...` (Google checks it matches the project);
   - show the requested permissions, including "See events on all your calendars", then allow.
3. **What the scope does** (60 s): the "Welcome to Waldo" screen says how many trips were found. Open the
   journal and show the Lisbon, Berlin and hotel-city trips with their dates, each with the calendar
   icon. Then switch to Google Calendar in another tab and show the matching events, so the reviewer sees
   where each trip came from. Say (or caption) that only the city and dates are kept.
4. **Sharing** (30 s): show the *Share trips automatically* setting in Settings and explain that on the
   day of arrival, the people the user chose get an email with the city and dates, never the event
   details. If you can, show one such email.
5. **Read only** (10 s): show that nothing was added or changed in Google Calendar.
6. **Disconnect** (20 s): Settings → Google Calendar → *Disconnect*, confirm, then show Waldo is gone from
   `myaccount.google.com/permissions`.

Captions or voice-over both work; reviewers mostly check steps 2 and 3.

**Voice-over** (read at a normal pace, about 3 minutes):

1. "This is Waldo, at waldo.community. Waldo tells the people you choose which city you're in, using
   your Google Calendar. Here's the privacy policy link."
2. "I'll sign up with Google. This is Google's consent screen for the app Waldo. In the address bar
   you can see our OAuth client ID. Waldo asks for my name and email, and read-only access to my
   calendar events and calendar list. I'll allow it."
3. "Waldo read my calendar and found my trips. Here's my journal: Lisbon from the 11th to the 15th of
   January, and Berlin from the 15th to the 19th. In Google Calendar you can see where they came from:
   the flight to Lisbon, the hotel stay, the flight to Berlin and the trip. Waldo keeps only the city
   and the dates. Event titles, addresses and attendees, like this lunch, are read to work out the city
   but never stored or shown to anyone."
4. "In Settings, Share trips automatically means that on the day I arrive, the people I chose get an
   email with the city and dates, never the event details."
5. "Waldo only reads the calendar. Nothing was added or changed."
6. "I can disconnect any time in Settings. That revokes Waldo's access, and Waldo no longer appears in
   my Google Account permissions."

## 4. Submit

Google Auth Platform → **Verification Center** → *Prepare for verification*, check the branding page,
add the scope justification and video, then submit. Reply to Google's emails from the developer contact
address; they often ask one follow-up question (usually about the video or the narrower-scope reasoning).

Until approval, people see the "Google hasn't verified this app" screen (Advanced → Go to Waldo) and at
most 100 accounts can ever grant the scope.
