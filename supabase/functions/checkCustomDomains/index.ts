// Scheduled every 10 minutes (20261211000001_custom_domains.sql).
// Waldo Pro custom domains: re-checks the DNS records of domains still being
// set up (first 14 days, then the person can press "Check again"), and live
// ones once a day so a removed record moves sending back to Waldo's address.
// When a domain first works for both email and links, its owner is told.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { customDomainLiveEmail, greetingName } from '../_shared/emailTemplates.js';
import { checkDomain } from '../_shared/customDomains.ts';

const SETUP_WINDOW_DAYS = 14;
const MAX_PER_RUN = 40;

serve(async () => {
  const db = getServiceClient();
  const now = Date.now();
  const since = new Date(now - SETUP_WINDOW_DAYS * 86_400_000).toISOString();
  const dayAgo = new Date(now - 86_400_000).toISOString();

  const { data: pending, error: e1 } = await db.from('custom_domains').select('*')
    .or('email_status.neq.verified,web_status.neq.verified')
    .gte('created_date', since)
    .order('last_checked_at', { ascending: true, nullsFirst: true })
    .limit(MAX_PER_RUN);
  if (e1) return Response.json({ error: e1.message }, { status: 500 });

  const { data: live, error: e2 } = await db.from('custom_domains').select('*')
    .eq('email_status', 'verified').eq('web_status', 'verified')
    .or(`last_checked_at.is.null,last_checked_at.lt.${dayAgo}`)
    .limit(MAX_PER_RUN);
  if (e2) return Response.json({ error: e2.message }, { status: 500 });

  let checked = 0;
  let announced = 0;
  for (const row of [...(pending ?? []), ...(live ?? [])]) {
    const fresh = await checkDomain(row).catch((e) => {
      console.error(`[checkCustomDomains] ${row.domain}:`, (e as Error).message);
      return null;
    });
    checked++;
    if (!fresh || fresh.live_notified_at || fresh.email_status !== 'verified' || fresh.web_status !== 'verified') continue;

    const { data: owner } = await db.from('users').select('id, email, display_name, full_name').eq('id', fresh.user_id).maybeSingle();
    if (owner?.email) {
      try {
        const { subject, html, preheader } = customDomainLiveEmail({
          firstName: greetingName(owner.display_name || owner.full_name, owner.email),
          domain: fresh.domain,
          fromAddress: `${fresh.from_local}@${fresh.domain}`,
          siteUrl: SITE_URL,
        });
        await sendEmail(owner.email, subject, html, 'Waldo', { preheader, campaign: 'custom_domain_live' });
        announced++;
      } catch (e) {
        console.error(`[checkCustomDomains] live email for ${fresh.domain}:`, (e as Error).message);
        continue;
      }
    }
    await db.from('custom_domains').update({ live_notified_at: new Date().toISOString() }).eq('id', fresh.id);
  }

  return Response.json({ checked, announced });
}, { internal: true });
