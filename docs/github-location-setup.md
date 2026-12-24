# GitHub profile location setup

Waldo can keep the location on someone's GitHub profile set to the city they're
in. It needs one GitHub **OAuth app**. Each person approves it once from the
Share page. Until the two secrets below are set, the card on Share stays hidden.

(Not a GitHub App: when we tried one that was approved but not installed on the
account, GitHub refused the update with `Resource not accessible by integration`,
even with the Profile permission. An OAuth app has nothing to install.)

1. Create an OAuth app at <https://github.com/settings/applications/new>:
   - Application name: `Waldo Days`
   - Homepage URL: `https://waldodays.com`
   - Redirect URI: `https://waldodays.com/status/callback`, with **Allow wildcard
     matching** off
   - Expire user access tokens: on (Waldo renews them)
2. On the app's page, copy the **Client ID** and generate a client secret.
3. Set them as Supabase function secrets `GITHUB_CLIENT_ID` and
   `GITHUB_CLIENT_SECRET`.
4. Apply `supabase/migrations/20261224000002_github_location.sql`, and deploy
   `workStatus` and `syncWorkStatus`.

Waldo asks for the `user` scope, the narrowest one that can edit a profile. It
covers profile details, email addresses and follows, and no code. Waldo only
ever sends the location.

The server code is in `supabase/functions/_shared/workStatus.ts`, next to Slack.
`node --experimental-strip-types scripts/test-github-location.mjs` checks it.
