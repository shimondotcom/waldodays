# Work chat status: setup

Waldo can keep someone's **Slack status** and **Roam status bubble** set to the
city they're in, e.g. "🇮🇱 Tel Aviv, Israel". Code: `supabase/functions/_shared/workStatus.ts`,
`functions/workStatus` (the Share page card), `functions/syncWorkStatus` (runs when
trips change, and hourly), migration `20261220000002_work_chat_status.sql`.

The "Work chat status" card on Share stays hidden until at least one app below
has its secrets set, so the code can go live before the apps exist.

Redirect URL for every app: `https://waldodays.com/status/callback`

---

## 1. Slack (about 10 minutes)

1. Go to <https://api.slack.com/apps> → **Create New App** → **From a manifest**,
   pick your workspace, and paste:

   ```yaml
   display_information:
     name: Waldo
     description: Keeps your Slack status set to the city you're in.
     long_description: Waldo sets your Slack status to the city you're in, like "Tel Aviv, Israel", and updates it when you arrive somewhere new, so your team always knows where you are. Only the city and country are shared. If you type your own status, Waldo leaves it alone. Disconnect any time on waldodays.com/Share.
     background_color: "#1f2937"
   oauth_config:
     redirect_urls:
       - https://waldodays.com/status/callback
     scopes:
       user:
         - users.profile:read
         - users.profile:write
   settings:
     org_deploy_enabled: false
     socket_mode_enabled: false
     token_rotation_enabled: false
   ```

2. **Basic Information**: upload the Waldo icon (512×512 or larger).
3. **Manage Distribution** → tick the checklist → **Activate Public Distribution**,
   so people in other workspaces can connect (no Slack review is needed for this).
4. Copy **Client ID** and **Client Secret** from Basic Information → App Credentials.
5. Set them as Supabase function secrets `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.

Notes
- Waldo asks only for user scopes. It never posts messages and never reads channels.
- Some companies require an admin to approve new apps. The person sees "request to install" in that case.
- Slack Marketplace listing is optional and comes later: it needs 10 active
  workspaces and its review takes up to about 10 weeks.

## 2. Roam (about 5 minutes)

1. In Roam: **Roam Administration → Developer → Add ApiClient** → type **OAuth**.
2. Redirect URI: `https://waldodays.com/status/callback`.
3. Scopes: `user:read` and `user:write.statusBubble`. Allow **personal access**.
4. Save, copy the Client ID and Client Secret, and set them as Supabase secrets
   `ROAM_CLIENT_ID` and `ROAM_CLIENT_SECRET`.

Notes
- A Roam bubble lasts 24 hours at most and holds 20 characters, so Waldo writes
  "🇮🇱 Tel Aviv, Israel" (or just the city when the country doesn't fit) and the
  hourly job sets it again every 12 hours.
- Roam's docs don't say whether an OAuth app made in one Roam can be connected
  by people in other Roams. Test with your own Roam first.

## 3. Deploy (after the pull request is merged)

1. Apply migration `20261220000002_work_chat_status.sql`.
2. Deploy `workStatus`, `syncWorkStatus` and `updateProfile` (all `verify_jwt = false`).
3. Set the secrets above. Optional: `WORK_STATUS_REDIRECT_URL` (default `<SITE_URL>/status/callback`).

---

## 4. Microsoft Teams: what to set up before it's built

Teams works differently: Waldo doesn't need a Teams app at all. It sets the
person's Teams **status message** through Microsoft Graph
(`POST /me/presence/setStatusMessage`, delegated permission `Presence.ReadWrite`).
That permission doesn't need an admin, but Microsoft blocks people from
approving apps from an **unverified publisher**, and many companies turn off
personal approval entirely (their IT then approves Waldo once for everyone).
Only work or school accounts can use it.

So the work is mostly paperwork, in this order:

### a. A Microsoft Entra tenant on your domain
1. Create a free Microsoft Entra ID tenant (sign up for a free Azure account at
   <https://azure.microsoft.com/free>, or use Microsoft 365 if you have it). Use a
   work account, not a personal Microsoft account.
2. In <https://entra.microsoft.com> → **Settings → Domain names → Add custom domain**:
   add `waldodays.com` and add the TXT record it shows in Namecheap. Wait for "Verified".
3. Turn on multifactor authentication for your admin account (required later).

### b. Microsoft AI Cloud Partner Program account (free)
1. Enroll at <https://partner.microsoft.com> (Partner Center) as a company. Use an
   email at `waldodays.com` (for example you@waldodays.com). The email domain
   must match the app's publisher domain.
2. Partner Center verifies the business: legal company name and address, the
   email, and sometimes documents. Allow a few days. If Waldo isn't its own
   company yet, use the legal entity you'd publish under.
3. When verified, note the **Partner One ID** (also called MPN ID) of the partner
   global account.

### c. The app registration
1. Entra → **App registrations → New registration**.
   - Name: Waldo
   - Supported account types: **Accounts in any organizational directory (multitenant)**
   - Redirect URI (Web): `https://waldodays.com/status/callback`
2. **API permissions** → Microsoft Graph → Delegated: `Presence.ReadWrite`,
   `User.Read`, `offline_access`.
3. **Certificates & secrets** → new client secret (24 months; put a reminder to renew).
   Keep the value for `TEAMS_CLIENT_ID` / `TEAMS_CLIENT_SECRET`.
4. **Branding & properties**: publisher domain `waldodays.com`, logo, home page
   `https://waldodays.com`, terms `https://waldodays.com/terms`, privacy
   `https://waldodays.com/privacy`.

### d. Publisher verification
1. Same page (**Branding & properties**) → **Publisher verification** → enter the
   Partner One ID → **Verify and save**. You need the Application Administrator
   role in Entra, Partner Admin or Account Admin in Partner Center, and an MFA sign-in.
2. The app then shows a blue "verified" badge on the consent screen, and people
   in other companies can connect it (unless their IT blocks personal approval).

When a–d are done, share the client ID and secret as Supabase secrets and the
Teams provider can be added to `workStatus.ts` (about 2 days: Microsoft sign-in,
token refresh, setStatusMessage with an expiry, and the card button). The
database table already accepts `teams`.

A Teams Store listing (needed only for a bot that posts arrivals or a `/waldo`
command inside Teams) is a separate, longer review and isn't needed for the status.
