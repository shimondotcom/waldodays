import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { profileOwnerEmail, subscriberEmail } = await req.json();

        if (!profileOwnerEmail || !subscriberEmail) {
            return Response.json({ error: 'profileOwnerEmail and subscriberEmail are required' }, { status: 400 });
        }

        const ownerEmail = profileOwnerEmail.trim().toLowerCase();
        const subEmail = subscriberEmail.trim().toLowerCase();

        // Find the profile owner's user account
        const owners = await base44.asServiceRole.entities.User.filter({ email: ownerEmail });
        if (!owners || owners.length === 0) {
            return Response.json({ error: 'Profile owner not found' }, { status: 404 });
        }
        const owner = owners[0];
        const ownerName = owner.full_name || ownerEmail;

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
            const origin = req.headers.get("origin") || SITE_URL;
            const unsubscribeUrl = `${origin}/Unsubscribe?token=${unsubscribeToken}`;

            const emailBody = `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2>You're now following ${ownerName}'s travels!</h2>
                    <p>You'll receive an email whenever ${ownerName} travels to a new location.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #888;">
                        Don't want these emails? <a href="${unsubscribeUrl}">Unsubscribe here</a>
                    </p>
                </div>
            `;

            await base44.asServiceRole.functions.invoke('sendEmailResend', {
                to: subEmail,
                subject: `You're following ${ownerName}'s travels`,
                html: emailBody,
                from_name: `${ownerName} via Waldo`
            });
        } catch (emailError) {
            console.warn("Subscriber email send failed:", emailError.message);
        }

        // Send notification email to Waldo user (non-blocking)
        try {
            const notificationBody = `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2>Someone is following your travels!</h2>
                    <p><strong>${subEmail}</strong> has subscribed to receive updates about your location changes.</p>
                    <p>You now have <em>${existing.length > 0 ? 'a returning' : 'a new'}</em> follower on Waldo.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #888;">
                        Manage your connections from your Waldo dashboard.
                    </p>
                </div>
            `;

            await base44.asServiceRole.functions.invoke('sendEmailResend', {
                to: ownerEmail,
                subject: `${subEmail} is following your travels`,
                html: notificationBody,
                from_name: 'Waldo'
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
