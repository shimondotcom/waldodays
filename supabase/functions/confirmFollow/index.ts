import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { followRequestEmail } from '../_shared/emailTemplates.js';
import { emailTranslator } from '../_shared/emailTranslator.js';

// "Follow this traveler", steps 2 and 3:
//   { token }                                   the follower clicked the link in the
//                                               confirmation email. The profile owner is
//                                               emailed an Approve / Decline link.
//   { approve_token }                           the owner opened that link: who is asking.
//   { approve_token, decision: 'approve'|'decline' }
//                                               the owner decided. Only an approval adds
//                                               the follower to their People (and so to
//                                               arrival emails).
// The owner's page asks for a click instead of approving on load, because mail
// scanners open links in emails.

const LINK_VALID_DAYS = 7;
const APPROVAL_VALID_DAYS = 30;

const days = (since: string) => (Date.now() - new Date(since).getTime()) / 86400_000;

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const db = getServiceClient();
        const body = await req.json();

        if (typeof body.approve_token === 'string' && body.approve_token) {
            return await ownerDecision(base44, db, body.approve_token, body.decision);
        }

        const { token } = body;
        if (!token || typeof token !== 'string') {
            return Response.json({ error: 'This link is invalid.' }, { status: 400 });
        }

        const { data: request, error } = await db.from('follow_requests').select('*').eq('token', token).maybeSingle();
        if (error) throw new Error(error.message);
        if (!request) {
            return Response.json({ error: 'This link is invalid or has already been used.' }, { status: 404 });
        }

        const owner = await findOwner(base44, request.owner_id);
        if (!owner) {
            return Response.json({ error: 'This traveler is no longer on Waldo.' }, { status: 404 });
        }
        const ownerName = owner.display_name || owner.full_name || 'this traveler';

        const existing = await base44.asServiceRole.entities.Connection.filter({
            user_id: owner.id,
            connected_user_email: request.email,
        });
        if (existing.length) {
            return Response.json({ success: true, owner_name: ownerName, alreadySubscribed: true });
        }
        if (request.confirmed_date) {
            return Response.json({ success: true, owner_name: ownerName, pending: true });
        }
        if (days(request.created_date) > LINK_VALID_DAYS) {
            return Response.json({ error: 'This link has expired. Please subscribe again from the profile page.' }, { status: 410 });
        }

        const approveToken = crypto.randomUUID();
        await db.from('follow_requests')
            .update({ confirmed_date: new Date().toISOString(), approve_token: approveToken })
            .eq('id', request.id);

        try {
            const approveUrl = `${SITE_URL}/follow/confirm?approve=${approveToken}`;
            const translator = emailTranslator(owner.language);
            const { subject, html, preheader } = followRequestEmail({ subscriberEmail: request.email, approveUrl, translator });
            await sendEmail(owner.email, subject, html, 'Waldo', {
                translator,
                preheader,
                reason: translator.t("You're getting this because you have a public profile on Waldo."),
            });
        } catch (emailError) {
            console.warn('Owner approval email failed:', emailError.message);
        }

        return Response.json({ success: true, owner_name: ownerName, pending: true });
    } catch (error) {
        console.error('confirmFollow error:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});

// deno-lint-ignore no-explicit-any
async function findOwner(base44: any, ownerId: string) {
    const owners = await base44.asServiceRole.entities.User.filter({ id: ownerId });
    const owner = owners[0];
    return owner && !owner.deleted ? owner : null;
}

// deno-lint-ignore no-explicit-any
async function ownerDecision(base44: any, db: any, approveToken: string, decision: unknown) {
    const { data: request, error } = await db.from('follow_requests').select('*').eq('approve_token', approveToken).maybeSingle();
    if (error) throw new Error(error.message);
    if (!request || !request.confirmed_date) {
        return Response.json({ error: 'This link is invalid.' }, { status: 404 });
    }
    const owner = await findOwner(base44, request.owner_id);
    if (!owner) {
        return Response.json({ error: 'This account is no longer on Waldo.' }, { status: 404 });
    }
    const follower = request.email;

    if (request.approved_date) return Response.json({ success: true, follower, status: 'approved' });
    if (request.declined_date) return Response.json({ success: true, follower, status: 'declined' });
    if (days(request.confirmed_date) > APPROVAL_VALID_DAYS) {
        return Response.json({ error: 'This request has expired. Nothing was shared.' }, { status: 410 });
    }

    if (decision === 'decline') {
        await db.from('follow_requests').update({ declined_date: new Date().toISOString() }).eq('id', request.id);
        return Response.json({ success: true, follower, status: 'declined' });
    }
    if (decision !== 'approve') {
        return Response.json({ success: true, follower, status: 'pending' });
    }

    const existing = await base44.asServiceRole.entities.Connection.filter({
        user_id: owner.id,
        connected_user_email: follower,
    });
    if (!existing.length) {
        await base44.asServiceRole.entities.Connection.create({
            user_id: owner.id,
            connected_user_email: follower,
            connected_user_name: follower,
            invited: true,
            visibility: 'connections',
            unsubscribe_token: crypto.randomUUID(),
        });
    }
    await db.from('follow_requests').update({ approved_date: new Date().toISOString() }).eq('id', request.id);
    return Response.json({ success: true, follower, status: 'approved' });
}
