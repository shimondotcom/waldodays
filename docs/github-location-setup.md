# GitHub profile location setup

Waldo can keep the location on someone's GitHub profile set to the city they're
in. It needs one GitHub App, and nobody has to install it: each person approves
it once from the Share page. Until the two secrets below are set, the card on
Share stays hidden.

1. Open this link while signed in to GitHub. It fills in the form:
   <https://github.com/settings/apps/new?name=Waldo%20Days&description=Keeps%20the%20location%20on%20your%20GitHub%20profile%20set%20to%20the%20city%20you%27re%20in.&url=https://waldodays.com&callback_urls[]=https://waldodays.com/status/callback&public=true&webhook_active=false&profile=write>
2. Check these before you press **Create GitHub App**:
   - Redirect URI: `https://waldodays.com/status/callback`, with **Allow wildcard
     matching** off (the link leaves it on)
   - Expire user authorization tokens: on
   - Webhook, Active: off
   - Account permissions, Profile: **Read and write**, and nothing else
   - Where can this app be installed: **Any account** (the link leaves it on
     "Only on this account")
3. On the app's page, copy the **Client ID** (not the App ID), then open
   **Credentials** and press **New secret**.
4. Set them as Supabase function secrets `GITHUB_CLIENT_ID` and
   `GITHUB_CLIENT_SECRET`.
5. Apply `supabase/migrations/20261224000002_github_location.sql`, and deploy
   `workStatus` and `syncWorkStatus`.

The server code is in `supabase/functions/_shared/workStatus.ts`, next to Slack.
`node --experimental-strip-types scripts/test-github-location.mjs` checks it.
