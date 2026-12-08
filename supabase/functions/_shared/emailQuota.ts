// Waldo Pro sending volume: how many update emails someone has sent this
// calendar month (UTC), against monthlyEmailQuota() in plans.js. Counted from
// public.deliveries (every update, nudge and resend), so it matches what
// Resend bills us for. Free and Plus have no monthly cap: their people limits
// bound them.
import { getServiceClient } from './compat.ts';
import { monthlyEmailQuota } from './plans.js';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export function monthStart(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** Update emails the user has sent since the start of this month. */
export async function emailsSentThisMonth(userId: string): Promise<number> {
  const { count, error } = await getServiceClient().from('deliveries')
    .select('id', { count: 'exact', head: true })
    .eq('sender_user_id', userId)
    .gte('sent_at', monthStart());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** { quota, sent, remaining } for the user this month; quota null = no cap. */
export async function emailUsage(user: Row): Promise<{ quota: number | null; sent: number; remaining: number | null; resets_at: string }> {
  const quota = monthlyEmailQuota(user);
  const sent = await emailsSentThisMonth(user.id).catch(() => 0);
  const now = new Date();
  const resets = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  return { quota, sent, remaining: quota == null ? null : Math.max(0, quota - sent), resets_at: resets };
}

export const QUOTA_MESSAGE = "Not sent: you've used this month's emails on your Waldo Pro plan. Pick a bigger volume, or send it to them when the month resets.";
