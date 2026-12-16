# Moving Waldo off Base44

Base44 ran the database, login, file storage, backend functions and scheduled jobs.
They now map to:

| Base44 | Replacement | Where in this repo |
|---|---|---|
| Entities (9 tables) | Supabase Postgres, row level security | `supabase/migrations/…_schema.sql` |
| Login (email+password, Google) | Supabase Auth, same methods + email sign-in links | `src/pages/Login.jsx`, `src/pages/ResetPassword.jsx` |
| File uploads | Supabase Storage, public `uploads` bucket | `…_storage.sql` |
| 29 backend functions | Supabase Edge Functions (same code, same names) | `supabase/functions/` |
| Workflows | pg_cron (06:00 UTC daily) + a database trigger for proximity alerts | `…_jobs.sql` |
| Hosting at waldo.community | Vercel | `vercel.json` |
| Email | Resend (unchanged) | `supabase/functions/_shared/email.js` |

Not carried over: the 4 empty functions (`foursquare`, `generateTestData`, `resolvePlaceFromUrl`,
`verifyInvite`); the paused "Reduce Expired Trial Connections" workflow (its function never
existed); Stripe (connected but unused by the code); Base44's page-view logging, visual editor
and MCP consent page.

## How users and data carry over

- Every record keeps its Base44 ID, owner and timestamps, so links between records survive.
- Users are matched **by email**. The first time someone signs in on the new site (Google, a
  sign-in link, or a password they set via "Forgot password"), their login is attached to their
  existing Waldo account. Accounts link only after the email address is verified.
- Base44 passwords cannot be exported. Password users choose a new one once via "Forgot password",
  or use Google / a sign-in link.
- Old email links (`/Unsubscribe?token=…`, `/friend-location?token=…`, `/u/<name>`) keep working.

## Steps

### 1. Supabase project
1. Create a project (Pro plan recommended for production — free projects pause when idle).
2. Authentication → URL Configuration: Site URL `https://waldo.community`; redirect URLs
   `https://waldo.community/**`, `https://www.waldo.community/**`, plus the Vercel preview URL.
3. Authentication → Sign In / Providers → Email: keep "Confirm email" **on** (account linking
   depends on it).
4. Authentication → Emails → SMTP: host `smtp.resend.com`, port `465`, user `resend`,
   password = a Resend API key, sender `notifications@waldo.community`, name `Waldo`.
5. Google sign-in: Base44 used its own Google app, so Waldo needs one. In Google Cloud Console
   create an OAuth client (Web) with redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`,
   then paste the client ID and secret into Supabase → Providers → Google.

### 2. Database, data and functions (Claude can do these with a Supabase access token)
1. Run migrations `…_schema.sql`, `…_storage.sql` and `…_grants.sql`.
2. Load the data:
   ```bash
   scripts/migrate/export_base44.sh .migration/export
   python3 -I scripts/migrate/build_import_sql.py .migration/export .migration/import.sql
   ```
   then run `.migration/import.sql` (one transaction).
3. Store the project URL in Vault, then run `…_jobs.sql` (after the import, so loading old
   trips doesn't send proximity emails):
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   ```
   Then pause the two daily jobs until cutover, so the new system doesn't email people
   alongside Base44:
   ```sql
   select cron.alter_job(jobid, active := false) from cron.job where jobname like 'waldo-%';
   ```
4. Function secrets: `RESEND_API_KEY`, `MAPBOX_ACCESS_TOKEN`, `TWITTER_API_KEY`,
   `TWITTER_API_SECRET_KEY`, `TWITTER_CALLBACK_URL`, optional `SITE_URL` (default
   `https://www.waldo.community`).
5. Deploy all functions: `supabase functions deploy --project-ref <ref>` (uses `supabase/config.toml`).

### 3. Files
- Save the Waldo logo (currently on Base44's storage) as `public/waldo-logo.png`. The sidebar,
  favicon and every email use it.
- Two users have avatars on Base44 storage; re-upload them to the `uploads` bucket and update
  `users.avatar`, or let those users re-upload.

### 4. Vercel
Import the GitHub repo, framework Vite, env vars `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY`. Test on the preview URL: sign in, add a trip, upload a photo,
invite a connection, open an unsubscribe link while signed out.

### 5. Cutover
1. Re-run step 2.2 against empty tables right before switching (truncate the tables first)
   so nothing written on Base44 in the meantime is lost.
2. Turn the daily jobs on (and turn off Base44's workflows):
   ```sql
   select cron.alter_job(jobid, active := true) from cron.job where jobname like 'waldo-%';
   ```
3. Point DNS for waldo.community at Vercel (Vercel shows the exact records; remove the old
   `base44.onrender.com` / `216.24.57.1` records).
4. Email the 7 users: Waldo moved; sign in with Google or use "Forgot password" once.

### 6. After about 2 weeks of the new site running cleanly
1. Base44: disconnect GitHub, remove the custom domain, delete the app.
2. GitHub → Settings → Applications → Installed GitHub Apps → Base44: remove repo access or uninstall.
   Check the repo's Webhooks and Deploy keys for anything Base44 left behind.
3. Revoke the Base44 access token created for the export.

## Email setup (current)

- Domain `waldo.community` is verified in Resend (DNS at Namecheap; leave those records alone).
- Sender: `Waldo <notifications@waldo.community>` (`EMAIL_FROM_ADDRESS` function secret).
- Key `waldo-supabase` (sending access, waldo.community only) is stored in two places, both
  in Supabase: the Edge Function secret `RESEND_API_KEY`, and Authentication → SMTP password.
  It is not needed on Vercel: the website has no server code that sends email.
- Minimal by design: no broadcasts, contacts or webhooks.

## Supabase custom domain (current)

- `auth.waldo.community` → Supabase project `dessdmkhmmoqcokaricp` (Pro plan + Custom Domain add-on).
  Namecheap records: CNAME `auth`, TXT `_cf-custom-hostname.auth`, TXT `_acme-challenge.auth`.
- The website uses `VITE_SUPABASE_URL=https://auth.waldo.community` (Vercel env var).
- Google OAuth client "Waldo Supabase" lists both redirect URIs:
  `https://auth.waldo.community/auth/v1/callback` and
  `https://dessdmkhmmoqcokaricp.supabase.co/auth/v1/callback`.
- The original `*.supabase.co` address keeps working (the scheduled jobs use it).

## Status: switched over (Nov 29, 2026)

- waldo.community serves from Vercel (project `waldo`, production branch `main`); www redirects to the apex.
- Base44 is unlinked from GitHub and its workflows are paused; the Supabase daily jobs are on.

## Clean-up: done (Dec 1, 2026)

- Base44 app "Waldo" (waldo-5c3b4f87.base44.app) deleted on Nov 29; it sits in Base44's
  "Recently deleted" (restorable until about Dec 29, then purged).
- No Base44 personal access tokens or workspace keys remain. The Supabase access token used
  for the migration is no longer valid.
- GitHub `shimondotcom/waldo`: no webhooks or deploy keys; only the Claude and Vercel apps
  have access. (The Base44 Builder app stays installed for another project, Shelf, but has
  no access to this repo.)
- The SendGrid DNS records were already gone. Expected Namecheap records for Vercel: two
  A `@` records (216.150.1.1, 216.150.16.1) and two TXT `_vercel` verification records.
  Also keep the TXT `google-site-verification` record (Search Console domain property, needed
  for the verified Google OAuth branding).

## Domain move to waldodays.com (Dec 2026)

- waldodays.com is the main address (Vercel; www redirects to the apex). waldo.community keeps
  serving the same site until the iPhone build that knows waldodays.com is installed, then it
  308-redirects to waldodays.com.
- Email sends from `notifications@waldodays.com` (Resend domain waldodays.com, ap-northeast-1).
- Sign-in moved too: the Supabase custom domain is now `auth.waldodays.com` (Namecheap: CNAME
  `auth`, TXT `_cf-custom-hostname.auth`, TXT `_acme-challenge.auth`), `VITE_SUPABASE_URL` points
  there, and Google client "Waldo Supabase" lists `https://auth.waldodays.com/auth/v1/callback`.
  auth.waldo.community no longer serves anything.
