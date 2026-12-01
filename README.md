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
  `api/sitemap.js` serves `/sitemap.xml`. Markup is shared with React via `src/proximity/render.js`.
- **Setup**: apply the migration, `supabase secrets set ANTHROPIC_API_KEY=...`, deploy the
  `proximity*` functions. Optional secrets: `PROXIMITY_MODEL` (default `claude-opus-5-5`),
  `PROXIMITY_EFFORT` (default `medium`), `PROXIMITY_TIME_BUDGET_MS` (default 330000; keep it under
  your plan's edge function wall-clock limit). To rewrite an issue by hand:
  `select public.waldo_call_function('proximityGenerate', '{"slug":"tel-aviv","force":true}');`
