// The parts of deleting a Waldo account that reach outside Waldo: the Stripe
// subscription, and the calendar, Slack / Roam / GitHub and X connections.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { revokeToken } from './googleCalendar.ts';
import { cancelSubscriptions } from './stripe.ts';
import { revoke as revokeX } from './twitter.ts';
import { clearStatus, revoke as revokeWorkStatus } from './workStatus.ts';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

/**
 * Cancels the user's subscription, then revokes and deletes every connection.
 * Run it before deleting anything else: if Stripe can't cancel, it throws with
 * the account still whole, so the person can try again instead of being
 * charged for an account they no longer have.
 */
export async function closeAccounts(db: SupabaseClient, user: Row) {
  await cancelSubscriptions(user);

  const forEach = async (table: string, letGo: (conn: Row) => Promise<void>) => {
    const { data, error } = await db.from(table).select('*').eq('user_id', user.id);
    if (error) throw new Error(error.message);
    for (const conn of data || []) {
      await letGo(conn);
      const { error: deleteError } = await db.from(table).delete().eq('id', conn.id);
      if (deleteError) throw new Error(deleteError.message);
    }
  };

  await forEach('calendar_connections', (conn) => revokeToken(conn.refresh_token || conn.access_token));
  // Slack and Roam also lose the status Waldo set. GitHub and X keep the last city.
  await forEach('status_connections', async (conn) => {
    await clearStatus(db, conn);
    await revokeWorkStatus(db, conn);
  });
  await forEach('twitter_connections', revokeX);
}
