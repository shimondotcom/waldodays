// Copies Resend's suppression list (addresses it won't deliver to after a hard
// bounce or spam report) into public.email_suppressions, and marks the
// connections that use those addresses. resendWebhook keeps it current
// (suppression.added / suppression.removed), so this is NOT scheduled.
// It needs a Resend key that can read suppressions; the RESEND_API_KEY the
// functions use is send-only on purpose, so this returns 401 with it. To
// backfill, export the list from Resend and insert into email_suppressions,
// then run select public.waldo_apply_email_suppressions().
// Internal: call through waldo_call_function.
import { getServiceClient, serve } from '../_shared/compat.ts';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function resend(path: string): Promise<Row> {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) throw new Error('RESEND_API_KEY is not set');
  const res = await fetch(`https://api.resend.com${path}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`Resend ${path}: ${res.status} ${await res.text()}`);
  return await res.json();
}

serve(async () => {
  try {
    const db = getServiceClient();
    const all: { email: string; origin: string }[] = [];
    let after = '';
    for (let page = 0; page < 200; page++) {
      const body = await resend(`/suppressions?limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`);
      const rows: Row[] = body.data || [];
      for (const r of rows) {
        const email = String(r.email || '').trim().toLowerCase();
        if (email) all.push({ email, origin: ['bounce', 'complaint', 'manual'].includes(r.origin) ? r.origin : 'bounce' });
      }
      if (!body.has_more || !rows.length) break;
      after = rows[rows.length - 1].id;
    }

    // An empty answer when we already hold a list is more likely an API change
    // than everyone being lifted: don't clear every connection on that.
    const { count: held } = await db.from('email_suppressions').select('email', { count: 'exact', head: true });
    if (!all.length && (held ?? 0) > 10) throw new Error('Resend returned no suppressions; leaving the list as it is');

    for (let i = 0; i < all.length; i += 500) {
      const { error } = await db.from('email_suppressions').upsert(all.slice(i, i + 500), { onConflict: 'email' });
      if (error) throw error;
    }
    // Lifted in Resend since: drop them here too.
    const current = new Set(all.map((r) => r.email));
    const { data: stored } = await db.from('email_suppressions').select('email');
    const lifted = (stored || []).map((r: Row) => r.email).filter((e: string) => !current.has(e));
    if (lifted.length) await db.from('email_suppressions').delete().in('email', lifted);

    // Mark connections whose address is on the list (and clear ones lifted).
    const { data: marked, error: markError } = await db.rpc('waldo_apply_email_suppressions');
    if (markError) throw markError;

    return Response.json({ suppressed: all.length, lifted: lifted.length, connections_updated: marked });
  } catch (error) {
    console.error('[syncSuppressions]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}, { internal: true });
