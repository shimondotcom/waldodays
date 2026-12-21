# Running your own Waldo

Waldo is a React site (Vite) on top of a Supabase project: Postgres with row level security,
Auth, Storage, about 45 Edge Functions (Deno) and pg_cron jobs. The hosted version runs the site on
Vercel; any static host that can rewrite paths works.

Plan on an afternoon. The core (accounts, trips, day counts, public profile) needs only Supabase
and a static host. Everything else (Google Calendar, email, maps, Slack, billing) is optional and
switches on when you add its keys.

## License

Waldo is under the [Business Source License 1.1](LICENSE). The licensor is Ageless Industries, LLC,
which sells the self-hosting licenses below and bills for the hosted plans.

| Use | Cost |
| --- | --- |
| Reading, changing and sharing the code | Free |
| Development, testing, staging | Free |
| One production copy, to try it, for 30 days | Free |
| **Personal**: one production copy, up to 5 accounts | $39 / year |
| **Team**: one production copy, up to 100 accounts | $299 / year |
| **Business**: unlimited accounts, help with setup | $999 / year |
| Each version, four years after it's published | Free (Apache 2.0) |

A license covers one production deployment (one Supabase project) and includes every update and
email support for the year. "Accounts" counts rows in `public.users`. Nonprofits, schools and
people who contribute to Waldo can ask for a free license.

To buy one, use the buttons at [waldodays.com/#open-source](https://waldodays.com/#open-source).

You may not offer Waldo as a hosted service to other people or companies under any of these
licenses; write to us if that's what you want to do. The Waldo name and logo aren't licensed: a
public copy needs its own name.

## What you need

| Service | For | Required |
| --- | --- | --- |
| [Supabase](https://supabase.com) (Pro plan recommended: free projects pause when idle) | Database, sign-in, files, functions, scheduled jobs | Yes |
| [Vercel](https://vercel.com) or another static host | The website | Yes |
| Node 20+, the [Supabase CLI](https://supabase.com/docs/guides/cli) | Building and deploying | Yes |
| [Resend](https://resend.com) and a domain you can add DNS records to | Sign-in links and every email | Strongly recommended |
| [Mapbox](https://mapbox.com) | Turning places into cities, maps | Recommended |
| Google Cloud project | Sign in with Google, Calendar sync, Contacts import | Optional |
| Slack app | Slack status | Optional |
| Stripe | Charging your own users (`BILLING_ENABLED`) | Optional, off by default |
| Cloudflare Turnstile | Bot protection on sign-up | Optional |

## 1. Supabase

1. Create a project. Note its **project ref** (the `xxxx` in `https://xxxx.supabase.co`), the
   **publishable (anon) key** and the **service role key**.
2. Link the repository and apply the schema:
   ```bash
   npm install
   npx supabase login
   npx supabase link --project-ref <project-ref>
   ```
   Before the migrations, store the project's address in Vault once (SQL editor):
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   ```
   Then:
   ```bash
   npx supabase db push
   ```
   This creates the tables, access rules, the `uploads` storage bucket and the scheduled jobs
   (`supabase/migrations/…_jobs.sql`). The jobs call edge functions with a random secret that the
   migration creates in Vault; nothing to copy by hand.
3. **Authentication → URL Configuration**: Site URL `https://<your domain>`; redirect URLs
   `https://<your domain>/**` and `http://localhost:5173/**`. Edit `supabase/config.toml` to match.
4. **Authentication → Sign In / Providers → Email**: keep "Confirm email" on. Accounts link to
   Waldo profiles only after the address is confirmed.

## 2. Edge functions

Set the secrets (only the ones for services you use):

```bash
npx supabase secrets set \
  SITE_URL=https://<your domain> \
  EMAIL_FROM_ADDRESS=notifications@<your domain> \
  RESEND_API_KEY=re_... \
  MAPBOX_ACCESS_TOKEN=pk.... \
  GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=...
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase.
The full list, by feature:

| Secret | Feature |
| --- | --- |
| `SITE_URL` | Links in emails (default is the hosted site, so set it) |
| `EMAIL_FROM_ADDRESS`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` | Email, delivery tracking |
| `MAPBOX_ACCESS_TOKEN` | Geocoding, maps |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URL` | Google sign-in, Calendar, Contacts |
| `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `WORK_STATUS_REDIRECT_URL` | Slack status ([docs/work-chat-setup.md](docs/work-chat-setup.md)) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Billing (README "Billing") |
| `TWITTER_API_KEY`, `TWITTER_API_SECRET_KEY`, `TWITTER_CALLBACK_URL` | X location sync (paused) |

Deploy every function. Each one checks the caller itself, so the gateway's JWT check is off for all
of them except `appSession`:

```bash
for f in supabase/functions/*/; do
  name=$(basename "$f")
  [ "$name" = "_shared" ] && continue
  if [ "$name" = "appSession" ]; then
    npx supabase functions deploy "$name"
  else
    npx supabase functions deploy "$name" --no-verify-jwt
  fi
done
```

## 3. The website

1. Point the site's `/functions/*` at your project: in `vercel.json`, change the `/functions/:name`
   rewrite's destination to `https://<project-ref>.supabase.co/functions/v1/:name`, and remove the
   two `waldo.community` redirects. (On another host, add the same rewrite, plus the fallback of
   every other path to `/index.html`.)
2. Environment variables (Vercel project settings, or `.env.local` for `npm run dev`; see
   `.env.example`):
   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable key>
   VITE_SITE_URL=https://<your domain>
   VITE_CONTACT_EMAIL=<address shown on the privacy and terms pages>
   ```
3. Deploy (`npm run build` builds into `dist/`).
4. Replace the hosted site's own text: `src/content/legal.js` (privacy policy and terms, company
   name and address), the homepage (`src/pages/Home.jsx`), `public/llms.txt`, `public/robots.txt`,
   `api/sitemap.js` and the email footer in `supabase/functions/_shared/emailLayout.js`. Search for
   `waldodays.com` to find the rest.

## 4. Email (Resend)

1. Add and verify your domain in Resend; create a sending key for it.
2. Supabase → **Authentication → Emails → SMTP**: host `smtp.resend.com`, port `465`, user
   `resend`, password = the key, sender `notifications@<your domain>`. Without this, Supabase's
   built-in mailer sends only a few sign-in emails an hour.
3. Set `RESEND_API_KEY` and `EMAIL_FROM_ADDRESS` (step 2 above).
4. Optional delivery tracking: README "Delivery tracking".

## 5. Google (optional)

Needed for "Sign in with Google", Calendar sync and Contacts import. Create an OAuth client of type
"Web application" with the redirect URIs `https://<your domain>/google/callback` and
`http://localhost:5173/google/callback`, enable the Google Calendar API (and People API for
contacts), and set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. The README's "Google Calendar sync"
section has the scopes and consent screen steps. Calendar scopes are "sensitive": until Google
verifies your app, people see an "unverified app" warning and at most 100 can connect.

## 6. Make yourself an admin

Sign up on your site, then in the SQL editor:

```sql
update public.users set role = 'admin' where email = '<your email>';
```

Admins get the dashboard at `/AdminDashboard` (email templates, growth numbers, resuming paused senders).

## Updating

```bash
git pull
npx supabase db push
# redeploy the functions (step 2) and the site
```

Migrations only ever move forward; read the new ones before you push them.

## Help

Licensed users: email the address on your license. Everyone else: open an issue on GitHub.
