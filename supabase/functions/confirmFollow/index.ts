import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail } from '../_shared/email.js';

// "Follow this traveler", step 2 of 2: the follower clicked the link in the
// confirmation email. Only now are they added as a connection of the profile owner.

const LINK_VALID_DAYS = 7;
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const db = getServiceClient();
        const { token } = await req.json();
        if (!token || typeof token !== 'string') {
            return Response.json({ error: 'This link is invalid.' }, { status: 400 });
        }

        const { data: request, error } = await db.from('follow_requests').select('*').eq('token', token).maybeSingle();
        if (error) throw new Error(error.message);
        if (!request) {
            return Response.json({ error: 'This link is invalid or has already been used.' }, { status: 404 });
        }

        const owners = await base44.asServiceRole.entities.User.filter({ id: request.owner_id });
        const owner = owners[0];
        if (!owner || owner.deleted) {
            return Response.json({ error: 'This traveler is no longer on Waldo.' }, { status: 404 });
        }
        const ownerName = owner.display_name || owner.full_name || 'this traveler';

        if (request.confirmed_date) {
            return Response.json({ success: true, owner_name: ownerName, alreadySubscribed: true });
        }
        if (Date.now() - new Date(request.created_date).getTime() > LINK_VALID_DAYS * 86400_000) {
            return Response.json({ error: 'This link has expired. Please subscribe again from the profile page.' }, { status: 410 });
        }

        const existing = await base44.asServiceRole.entities.Connection.filter({
            user_id: owner.id,
            connected_user_email: request.email,
        });
        if (!existing.length) {
            await base44.asServiceRole.entities.Connection.create({
                user_id: owner.id,
                connected_user_email: request.email,
                connected_user_name: request.email,
                invited: true,
                visibility: 'connections',
                unsubscribe_token: crypto.randomUUID(),
            });
        }
        await db.from('follow_requests').update({ confirmed_date: new Date().toISOString() }).eq('id', request.id);

        if (!existing.length) {
            try {
                await sendEmail(owner.email, `${request.email} is following your travels`, `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2>Someone is following your travels!</h2>
                    <p><strong>${escapeHtml(request.email)}</strong> confirmed they want updates about your location changes.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #888;">Manage your connections from your Waldo dashboard.</p>
                </div>
            `, 'Waldo');
            } catch (emailError) {
                console.warn('Owner notification failed:', emailError.message);
            }
        }

        return Response.json({ success: true, owner_name: ownerName, alreadySubscribed: existing.length > 0 });
    } catch (error) {
        console.error('confirmFollow error:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
