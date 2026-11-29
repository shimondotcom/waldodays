import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { escapeHtml, sendEmail, SITE_URL } from '../_shared/email.js';
import { newFollowerEmail, subscribedEmail } from '../_shared/emailTemplates.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { profileOwnerEmail, subscriberEmail } = await req.json();

        if (!profileOwnerEmail || !subscriberEmail) {
            return Response.json({ error: 'profileOwnerEmail and subscriberEmail are required' }, { status: 400 });
        }

        const ownerEmail = profileOwnerEmail.trim().toLowerCase();
        const subEmail = String(subscriberEmail).trim().toLowerCase();
        if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(subEmail) || subEmail.length > 254) {
            return Response.json({ error: 'Please enter a valid email address' }, { status: 400 });
        }

        // Find the profile owner's user account
        const owners = await base44.asServiceRole.entities.User.filter({ email: ownerEmail });
        if (!owners || owners.length === 0) {
            return Response.json({ error: 'Profile owner not found' }, { status: 404 });
        }
        const owner = owners[0];
        const ownerName = owner.display_name || owner.full_name || 'A Waldo user';

        // Check for existing connection
        const existing = await base44.asServiceRole.entities.Connection.filter({
            user_id: owner.id,
            connected_user_email: subEmail
        });

        const unsubscribeToken = existing.length > 0 ? existing[0].unsubscribe_token : crypto.randomUUID();

        const connectionData = {
            user_id: owner.id,
            connected_user_email: subEmail,
            connected_user_name: subEmail,
            invited: true,
            visibility: 'connections',
            unsubscribe_token: unsubscribeToken
        };

        if (existing.length > 0) {
            await base44.asServiceRole.entities.Connection.update(existing[0].id, connectionData);
        } else {
            await base44.asServiceRole.entities.Connection.create(connectionData);
        }

        // Send confirmation email to subscriber (non-blocking)
        try {
            const unsubscribeUrl = `${SITE_URL}/Unsubscribe?token=${unsubscribeToken}`;
            const { subject, html, preheader } = subscribedEmail({ ownerName });
            await sendEmail(subEmail, subject, html, `${ownerName} via Waldo`, {
                preheader,
                unsubscribeUrl,
                reason: `You're getting this because this address subscribed to ${escapeHtml(ownerName)}'s travels on Waldo.`,
            });
        } catch (emailError) {
            console.warn("Subscriber email send failed:", emailError.message);
        }

        // Send notification email to Waldo user (non-blocking)
        try {
            const { subject, html, preheader } = newFollowerEmail({
                subscriberEmail: subEmail,
                returning: existing.length > 0,
                siteUrl: SITE_URL,
            });
            await sendEmail(ownerEmail, subject, html, 'Waldo', {
                preheader,
                reason: "You're getting this because you have a public profile on Waldo.",
            });
        } catch (emailError) {
            console.warn("Waldo user notification email failed:", emailError.message);
        }

        return Response.json({ success: true, alreadySubscribed: existing.length > 0 });

    } catch (error) {
        console.error("subscribeToProfile error:", error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
