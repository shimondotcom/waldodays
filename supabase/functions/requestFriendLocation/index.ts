import { createClientFromRequest, serve } from '../_shared/compat.ts';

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
        const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const requesterName = escapeHtml(user.display_name || user.full_name || user.email);
        const friendFirstName = escapeHtml(friend_name ? String(friend_name).split(' ')[0] : 'there');

        // Update the Connection with pending status and token
        await base44.asServiceRole.entities.Connection.update(connection_id, {
            home_base_status: 'pending',
            home_base_request_token: token
        });

        const appBaseUrl = 'https://www.waldo.community';
        const encodedName = encodeURIComponent(requesterName);
        const submitUrl = `${appBaseUrl}/friend-location?token=${token}&from=${encodedName}`;

        // Fetch email template from DB
        const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'home_base_request' });
        let subject = `Hey ${friendFirstName}, where in the world are you based? 🌍`;
        let htmlBody = '';

        if (templates && templates.length > 0) {
            const tpl = templates[0];
            subject = (tpl.subject || subject)
                .replaceAll('{{requester_name}}', requesterName)
                .replaceAll('{{friend_first_name}}', friendFirstName);
            htmlBody = (tpl.body || '')
                .replaceAll('{{requester_name}}', requesterName)
                .replaceAll('{{friend_first_name}}', friendFirstName)
                .replaceAll('{{submit_url}}', submitUrl);
        } else {
            htmlBody = `
  <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#111827;">Hey ${friendFirstName}, where are you based? 🌍</h1>
  <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 16px;">${requesterName} is building a map of where their friends and family are based in the world — and wants to add you to it.</p>
  <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px;">Just click the button below and share your home city. It only takes a second, and no app is required.</p>
  <p style="text-align:center;padding-bottom:24px;">
    <a href="${submitUrl}" style="background:#E53935;color:#fff;font-size:16px;font-weight:700;padding:14px 40px;border-radius:10px;text-decoration:none;display:inline-block;">Share My Home Base →</a>
  </p>
  <p style="color:#9ca3af;font-size:13px;text-align:center;margin:0;">Don't want to share? Simply ignore this email.</p>
`;
        }

        await base44.asServiceRole.functions.invoke('sendEmailResend', {
            to: friend_email,
            subject,
            html: htmlBody,
            from_name: requesterName
        });

        console.log(`Home base request sent to ${friend_email}, connection id: ${connection_id}`);
        return Response.json({ success: true, record_id: connection_id });

    } catch (error) {
        console.error('requestFriendLocation error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
