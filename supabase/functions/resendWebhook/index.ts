// Receives Resend email events and updates public.deliveries.
//
// Setup (Resend dashboard -> Webhooks): endpoint
//   https://<project-ref>.supabase.co/functions/v1/resendWebhook
// with the events email.sent, email.delivered, email.delivery_delayed,
// email.bounced, email.complained, email.failed, email.suppressed,
// email.opened, email.clicked, suppression.added, suppression.removed.
// Put its signing secret (whsec_...) in the RESEND_WEBHOOK_SECRET function
// secret. Opens and clicks are only reported when open/click tracking is
// turned on for the sending domain in Resend.
//
// Events for emails that aren't updates (invites, digests, Proximity...) have
// no deliveries row. Their hard bounces still mark the address as bounced on
// every connection that uses it, so updates aren't sent to it and the sender
// is told to check it.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { verifySvix } from '../_shared/svix.ts';
import { checkSender } from '../_shared/sendingHealth.ts';

// How far along a delivery is, so late or out-of-order events never move it back.
const RANK: Record<string, number> = {
  queued: 0, sent: 1, delayed: 1, delivered: 2, failed: 3, bounced: 3, complained: 3,
};

serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

  const secret = Deno.env.get('RESEND_WEBHOOK_SECRET');
  if (!secret) {
    console.error('[resendWebhook] RESEND_WEBHOOK_SECRET is not set');
    return Response.json({ error: 'Not configured' }, { status: 500 });
  }
  const body = await req.text();
  if (!(await verifySvix(req.headers, body, secret))) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // deno-lint-ignore no-explicit-any
  let event: any;
  try {
    event = JSON.parse(body);
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const type: string = event?.type || '';
  const db = getServiceClient();

  // Resend's do-not-send list (public.email_suppressions). Connections with the
  // address are marked, or cleared when Resend lifts it.
  if (type === 'suppression.added' || type === 'suppression.removed') {
    const address = String(event?.data?.email || '').trim().toLowerCase();
    if (!address) return Response.json({ ignored: true });
    const like = address.replace(/[\\%_]/g, (c) => `\\${c}`);
    if (type === 'suppression.added') {
      const origin = ['bounce', 'complaint', 'manual'].includes(event.data.origin) ? event.data.origin : 'bounce';
      await db.from('email_suppressions').upsert({ email: address, origin }, { onConflict: 'email' });
      await db.from('connections')
        .update({ email_status: origin === 'bounce' ? 'bounced' : 'complained' })
        .ilike('connected_user_email', like).eq('email_status', 'ok');
    } else {
      await db.from('email_suppressions').delete().eq('email', address);
      await db.from('connections').update({ email_status: 'ok' }).ilike('connected_user_email', like);
    }
    return Response.json({ ok: true });
  }

  const emailId = event?.data?.email_id;
  if (!emailId || !type.startsWith('email.')) return Response.json({ ignored: true });

  const { data: delivery, error } = await db.from('deliveries').select('*').eq('provider_id', emailId).maybeSingle();
  if (error) {
    console.error('[resendWebhook] lookup failed:', error.message);
    return Response.json({ error: 'Lookup failed' }, { status: 500 }); // Resend retries
  }
  if (!delivery) {
    const hardBounce = type === 'email.suppressed'
      || (type === 'email.bounced' && !/transient/i.test(event.data?.bounce?.type || ''));
    const to: string[] = Array.isArray(event.data?.to) ? event.data.to : [event.data?.to].filter(Boolean);
    if (hardBounce && to.length) {
      for (const email of to) {
        await db.from('connections')
          .update({ email_status: 'bounced' })
          .ilike('connected_user_email', String(email).replace(/[\\%_]/g, (c) => `\\${c}`))
          .or('email_status.is.null,email_status.neq.complained');
      }
      return Response.json({ ok: true, marked: to.length });
    }
    return Response.json({ ignored: true });
  }

  const at = event.created_at || new Date().toISOString();
  // deno-lint-ignore no-explicit-any
  const fields: Record<string, any> = {};
  const moveTo = (status: string) => {
    if ((RANK[status] ?? 0) > (RANK[delivery.status] ?? 0) || (status === 'complained' && delivery.status !== 'complained')) {
      fields.status = status;
    }
  };
  let connectionStatus: string | null = null;

  switch (type) {
    case 'email.sent':
      moveTo('sent');
      fields.sent_at = delivery.sent_at || at;
      break;
    case 'email.delivered':
      moveTo('delivered');
      fields.delivered_at = delivery.delivered_at || at;
      break;
    case 'email.delivery_delayed':
      moveTo('delayed');
      break;
    case 'email.bounced': {
      const bounceType = event.data?.bounce?.type;
      if (bounceType && /transient/i.test(bounceType)) {
        moveTo('delayed');
        fields.error = event.data?.bounce?.message || 'Temporary delivery problem';
      } else {
        moveTo('bounced');
        fields.bounced_at = at;
        fields.error = event.data?.bounce?.message || 'The address rejected the email';
        connectionStatus = 'bounced';
      }
      break;
    }
    case 'email.complained':
      moveTo('complained');
      fields.complained_at = at;
      fields.error = 'Marked as spam';
      connectionStatus = 'complained';
      break;
    // Resend didn't send it: the address bounced or reported spam before
    // (Resend's suppression list, shared by everything sent from this account).
    case 'email.suppressed':
      moveTo('bounced');
      fields.bounced_at = at;
      fields.error = 'Not sent: an earlier email to this address bounced. Check the email address.';
      connectionStatus = 'bounced';
      break;
    case 'email.failed':
      moveTo('failed');
      fields.error = event.data?.failed?.reason || 'Could not be sent';
      break;
    case 'email.opened':
      // An open means it arrived, even if the delivered event is late.
      moveTo('delivered');
      fields.delivered_at = delivery.delivered_at || at;
      fields.opened_at = delivery.opened_at || at;
      fields.open_count = (delivery.open_count || 0) + 1;
      break;
    case 'email.clicked':
      moveTo('delivered');
      fields.delivered_at = delivery.delivered_at || at;
      fields.opened_at = delivery.opened_at || at;
      fields.clicked_at = delivery.clicked_at || at;
      break;
    default:
      return Response.json({ ignored: true });
  }

  if (Object.keys(fields).length) {
    const { error: updateError } = await db.from('deliveries').update(fields).eq('id', delivery.id);
    if (updateError) {
      console.error('[resendWebhook] update failed:', updateError.message);
      return Response.json({ error: 'Update failed' }, { status: 500 });
    }
  }

  // Stop emailing an address that bounced or reported spam, until the owner
  // changes it (a trigger resets email_status when the address changes).
  if (connectionStatus && delivery.connection_id) {
    await db.from('connections')
      .update({ email_status: connectionStatus })
      .eq('id', delivery.connection_id)
      .eq('connected_user_email', delivery.recipient_email);
  }

  // Too many bounces or spam reports pause the sender (spam safeguard).
  if (connectionStatus && delivery.sender_user_id) {
    try {
      await checkSender(delivery.sender_user_id);
    } catch (e) {
      console.error('[resendWebhook] sender check failed:', (e as Error).message);
    }
  }

  return Response.json({ ok: true });
});
