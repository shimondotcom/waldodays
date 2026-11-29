import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';

const SHIMON_EMAIL = 'hello@waldodays.com';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { email, firstName, lastName } = await req.json();

        if (!email || !email.trim()) {
            return Response.json({ error: 'Email is required' }, { status: 400 });
        }

        const trimmedEmail = email.trim().toLowerCase();

        // Find Shimon's user account
        const users = await base44.asServiceRole.entities.User.filter({ email: SHIMON_EMAIL });
        if (!users || users.length === 0) {
            return Response.json({ error: 'Owner account not found' }, { status: 500 });
        }
        const shimon = users[0];

        // Check for existing connection
        const existing = await base44.asServiceRole.entities.Connection.filter({
            user_id: shimon.id,
            connected_user_email: trimmedEmail
        });

        const unsubscribeToken = crypto.randomUUID();
        const connectionData = {
            user_id: shimon.id,
            connected_user_email: trimmedEmail,
            connected_user_name: (firstName && lastName) ? `${firstName} ${lastName}` : (firstName || trimmedEmail),
            first_name: firstName || null,
            last_name: lastName || null,
            invited: true,
            visibility: 'connections',
            unsubscribe_token: existing.length > 0 ? existing[0].unsubscribe_token : unsubscribeToken
        };

        if (existing.length > 0) {
            await base44.asServiceRole.entities.Connection.update(existing[0].id, connectionData);
        } else {
            await base44.asServiceRole.entities.Connection.create(connectionData);
        }

        // Send confirmation email
        const origin = req.headers.get("origin") || SITE_URL;
        const unsubscribeUrl = `${origin}/Unsubscribe?token=${connectionData.unsubscribe_token}`;

        const emailBody = `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>You're now following Shimon's travels!</h2>
                <p>Hi${firstName ? ` ${firstName}` : ''},</p>
                <p>You've subscribed to location updates from <strong>Shimon</strong>. You'll receive an email whenever he travels to a new location.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                <p style="font-size: 12px; color: #888;">
                    Don't want these emails? <a href="${unsubscribeUrl}">Unsubscribe here</a>
                </p>
            </div>
        `;

        const res = await base44.asServiceRole.functions.invoke('sendEmailResend', {
            to: trimmedEmail,
            subject: "You're following Shimon's travels",
            html: emailBody,
            from_name: "Shimon via Waldo"
        });

        if (res && res.error) {
            console.error("Email send failed:", res.error);
        }

        return Response.json({ success: true, alreadySubscribed: existing.length > 0 });

    } catch (error) {
        console.error("subscribeToUpdates error:", error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
