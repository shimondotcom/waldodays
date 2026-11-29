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
