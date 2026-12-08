// Waldo Pro: connect your own domain (see _shared/customDomains.ts).
//
// Body: { action, ... }
//   'status'                         -> the user's domain and the DNS records to add (or { domain: null })
//   'connect'  { domain, fromLocal? } -> sets it up in Resend and Vercel, replacing any earlier domain
//   'check'                          -> re-checks the records now
//   'from'     { fromLocal }          -> changes the From address (hello@...)
//   'remove'                         -> disconnects it; emails go back to "<name> via Waldo"
import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { canUse } from '../_shared/plans.js';
import { checkDomain, DomainError, getDomainRow, publicStatus, removeDomain, setFromLocal, setupDomain } from '../_shared/customDomains.ts';

const UPGRADE = 'Your own domain is part of Waldo Pro.';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'status';
    const row = await getDomainRow(user.id);

    switch (action) {
      case 'status':
        return Response.json(publicStatus(row, user));

      case 'connect': {
        if (!canUse(user, 'custom_domain')) return Response.json({ error: UPGRADE, upgrade: true }, { status: 402 });
        const saved = await setupDomain(user, body.domain, body.fromLocal);
        return Response.json(publicStatus(saved, user));
      }

      case 'check': {
        if (!row) return Response.json({ error: 'No domain connected' }, { status: 404 });
        return Response.json(publicStatus(await checkDomain(row), user));
      }

      case 'from': {
        if (!row) return Response.json({ error: 'No domain connected' }, { status: 404 });
        return Response.json(publicStatus(await setFromLocal(row, body.fromLocal), user));
      }

      case 'remove': {
        if (row) await removeDomain(row);
        return Response.json(publicStatus(null, user));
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
