import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { escapeHtml, renderStoredTemplate, sendEmail } from '../_shared/email.js';
import { greetingName } from '../_shared/emailTemplates.js';
import { senderFor, senderOptions } from '../_shared/customDomains.ts';

function generateToken() {
    const array = new Uint8Array(24);
    crypto.getRandomValues(array);
    return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { connection_id, friend_name } = await req.json();

        if (!connection_id) {
            return Response.json({ error: 'connection_id is required' }, { status: 400 });
        }

        // Only the owner of a connection may send it a request (row level security
        // limits this lookup to the caller's own connections), and the email goes to
        // the address stored on that connection, never one supplied by the caller.
        const owned = await base44.entities.Connection.filter({ id: connection_id, user_id: user.id });
        if (!owned.length) {
            return Response.json({ error: 'Connection not found' }, { status: 404 });
        }
        const friend_email = owned[0].connected_user_email;
        if (!friend_email) {
            return Response.json({ error: 'This connection has no email address' }, { status: 400 });
        }

        const token = generateToken();
        // Raw text; renderStoredTemplate escapes it for the HTML body.
        const requesterName = String(user.display_name || user.full_name || user.email);
        const friendFirstName = greetingName(friend_name || owned[0].first_name || owned[0].connected_user_name, friend_email) || 'there';

        // "Where are you?": mark the request pending with a fresh one-time link.
        // Any earlier answer stays on the connection until they reply again.
        await base44.asServiceRole.entities.Connection.update(connection_id, {
            home_base_status: 'pending',
            home_base_request_token: token,
            where_requested_at: new Date().toISOString(),
        });

        // Waldo Pro: sent from the requester's own domain, and answered on it.
        const sender = await senderFor(user);
        const submitUrl = `${sender.siteUrl}/friend-location?token=${token}&from=${encodeURIComponent(requesterName)}`;

        const { subject, html } = await renderStoredTemplate(base44.asServiceRole.entities, 'where_are_you_request', {
            requester_name: requesterName,
            friend_first_name: friendFirstName,
            submit_url: submitUrl,
        });

        await sendEmail(friend_email, subject, html, sender.fromName, {
            ...senderOptions(sender),
            campaign: 'where_are_you_request',
            preheader: `${requesterName} might know people or good spots where you are. One quick answer, no tracking.`,
            reason: `You're getting this because ${escapeHtml(requesterName)} asked where you are on Waldo.`,
        });

        console.log(`Where are you? request sent to ${friend_email}, connection id: ${connection_id}`);
        return Response.json({ success: true, record_id: connection_id });

    } catch (error) {
        console.error('requestFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
