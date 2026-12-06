# Waldo for iPhone and Android

The apps are the Waldo web app packaged with [Capacitor](https://capacitorjs.com) (`ios/`,
`android/`, `capacitor.config.json`). They run the same React build, bundled into the app, so
almost everything is shared with the website. What the app adds is **phone contacts**: one
"Allow" and the address book stays synced.

## What's different in the app

`src/lib/native.js` (`isNativeApp()`) switches these:

| | Website | App |
|---|---|---|
| Contacts | Google import, file upload, Chrome's picker on Android | **Sync phone contacts**: the whole address book (names and emails), re-synced when the app opens or comes back to the front, at most every 12 hours (`src/lib/deviceContacts.js`, `googleContacts` action `sync_phone`, source `phone`, replaces the previous phone sync) |
| Sign-in | Password, email link, Google | Password, or an **8-digit code from the email** (`supabase.auth.verifyOtp`). Email links open the website, and Google blocks its sign-in inside apps. |
| Google Calendar | Connect in place | "Connect" opens waldo.community in Safari. The connection is saved on the server, so the app shows it afterwards. |
| Start page | Homepage | Sign-in, then Post (`/Updates`) |
| Bot check | Turnstile | Off (it can't run on `capacitor://localhost`). The honeypot stays. |

The first sync happens when the person taps **Sync phone contacts**, in Connections → Import or
on Get started. That's when iOS/Android asks for permission. After that, syncs are silent.

## Before shipping: put the code in the sign-in emails

The app signs people in with the code (`{{ .Token }}`, 8 digits) from the same email that carries
the link. The **Magic Link** and **Confirm signup** templates (Supabase → Authentication → Email
Templates; they aren't in this repo) don't show it while Waldo is web-only. Before the app ships,
add this under the button in both, and change "This link works once and expires in an hour." to
"This link and code work once and expire in an hour.":

```html
<div style="margin:0 0 24px;padding:16px 18px;background:#F7F4EF;border-radius:14px;">
<p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#78716C;">Using the Waldo app? Enter this code:</p>
<p style="margin:0;font-family:'SF Mono',Menlo,Consolas,monospace;font-size:26px;line-height:1.2;font-weight:600;letter-spacing:4px;color:#1C1917;">{{ .Token }}</p>
</div>
```

Without it, app users can still sign in with a password.

## Build and run (needs a Mac with Xcode for iOS, Android Studio for Android)

```bash
npm install
cp .env.example .env.local    # VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY: same values as Vercel
npm run build:app             # vite build + cap sync (copies dist/ into ios/ and android/)
```

```bash
npx cap open ios              # Xcode: pick your Team under Signing & Capabilities, then Run
```

```bash
npx cap open android          # Android Studio: Run
```

Run `npm run build:app` again after every web change. The apps ship the build they were made with,
so the website and the apps can be on different versions. Keep server changes backwards-compatible.

## Shipping

- **App Store**: Apple Developer Program ($99/year). In Xcode, Product → Archive → Distribute →
  App Store Connect, then TestFlight, then submit.
  - Bundle ID `community.waldo.app` (`capacitor.config.json`; change it before the first upload if
    you want another one).
  - Privacy "nutrition label": Contacts (names and emails), linked to the user, used for app
    functionality, not for tracking. Plus email, name and photos, as on the website.
  - Review notes: give Apple a test account (email and password), and explain that contacts are
    only used to let the person choose who to share with, and nobody is contacted automatically.
  - Already in place: account deletion (Profile → Delete Account), and the privacy policy covers
    phone contacts.
- **Google Play**: a Play Console account ($25 once). Build → Generate Signed Bundle, then upload.
  Contacts is a sensitive permission: fill in the Data safety form the same way, and the
  permissions declaration if Play asks.

## Before turning on billing (`BILLING_ENABLED`)

Apple doesn't allow paying for a digital subscription through Stripe inside an iOS app, outside
the US storefront. Before billing goes live, the iOS app must either hide upgrade buttons and
links to pricing (`isNativeApp()` plus `nativePlatform() === 'ios'`), or offer In-App Purchase.
Google Play has similar rules.

## Not done yet

- **Universal links**, so email links and Google open in the app instead of the website. This needs
  your Apple Team ID in `/.well-known/apple-app-site-association` on waldo.community and the
  Associated Domains capability in Xcode. The code sign-in covers sign-in without it.
- **Push notifications** (would need `@capacitor/push-notifications` plus APNs/FCM setup).

## App icon and splash screen

The icon is the Waldo mark (red hexagon `#F62F42`, white pin) on the page colour `#F7F4EF`; the
splash is the same mark on light (`#F7F4EF`) or dark (`#1C1917`). Sources are in `assets/`, drawn
by `scripts/app-icons.cjs`. To change them, edit that script, then:

```bash
node scripts/app-icons.cjs
```

```bash
npx @capacitor/assets generate --ios --android --iconBackgroundColor '#F7F4EF' --iconBackgroundColorDark '#1C1917' --splashBackgroundColor '#F7F4EF' --splashBackgroundColorDark '#1C1917'
```

(Pass `--ios --android`: without them the tool also rewrites the website's `public/manifest.json`.)
