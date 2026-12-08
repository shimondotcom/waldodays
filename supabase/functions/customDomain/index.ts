// Waldo Pro: connect your own domain (see _shared/customDomains.ts).
//
// Body: { action, ... }
//   'status'                         -> the user's domain and the DNS records to add (or { domain: null })
//   'connect'  { domain, fromLocal? } -> sets it up in Resend and Vercel, replacing any earlier domain
//   'check'                          -> re-checks the records now
//   'from'     { fromLocal }          -> changes the From address (hello@...)
//   'style'    { style }              -> saves the look of your emails (brandStyle.js); null resets it
//   'match'    { siteUrl? }           -> reads your own website and saves a matching look
//   'remove'                         -> disconnects it; emails go back to "<name> via Waldo"
// Every answer also carries `usage`: { quota, sent, remaining, resets_at } for this month's emails.
import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { canUse } from '../_shared/plans.js';
import { emailUsage } from '../_shared/emailQuota.ts';
import { checkDomain, DomainError, getDomainRow, matchSiteStyle, publicStatus, removeDomain, setFromLocal, setStyle, setupDomain } from '../_shared/customDomains.ts';

const UPGRADE = 'Your own domain is part of Waldo Pro.';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'status';
    const row = await getDomainRow(user.id);
    // deno-lint-ignore no-explicit-any
    const reply = async (r: any) => Response.json({ ...publicStatus(r, user), usage: await emailUsage(user) });

    switch (action) {
      case 'status':
        return reply(row);

      case 'connect': {
        if (!canUse(user, 'custom_domain')) return Response.json({ error: UPGRADE, upgrade: true }, { status: 402 });
        const saved = await setupDomain(user, body.domain, body.fromLocal);
        return reply(saved);
      }

      case 'check': {
        if (!row) return Response.json({ error: 'No domain connected' }, { status: 404 });
        return reply(await checkDomain(row));
      }

      case 'from': {
        if (!row) return Response.json({ error: 'No domain connected' }, { status: 404 });
        return reply(await setFromLocal(row, body.fromLocal));
      }

      case 'style': {
        if (!row) return Response.json({ error: 'No domain connected' }, { status: 404 });
        return reply(await setStyle(row, body.style));
      }

      case 'match': {
        if (!row) return Response.json({ error: 'No domain connected' }, { status: 404 });
        return reply(await matchSiteStyle(row, body.siteUrl));
      }

      case 'remove': {
        if (row) await removeDomain(row);
        return reply(null);
      }

      default:
        return Response.json({ error: `Unknown action ${action}` }, { status: 400 });
    }
  } catch (error) {
    const status = error instanceof DomainError ? error.status : 500;
    console.error('[customDomain]', (error as Error).message);
    return Response.json({ error: (error as Error).message }, { status: status >= 400 && status < 600 ? status : 500 });
  }
});
