import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

export function generateInviteCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { email, firstName, lastName, mobilePhone, receivesSms } = await req.json();
        
        if (!email && !mobilePhone) {
             return Response.json({ error: 'Email or Phone is required' }, { status: 400 });
        }

        // 1. Check if the user already exists in the system
        let existingUser = null;
        if (email) {
            // Using Service Role to check across all users if necessary, or standard filtering if permitted.
            // Standard user filtering might be restricted.
            // Assuming admin access is needed to check if a user exists by email?
            // Actually, `base44.entities.User` usually allows listing users if permitted.
            // If not, we might need service role.
            // Let's try standard first, fallback or assume service role if needed. 
            // For now, we'll use service role to be sure we find them.
            const users = await base44.asServiceRole.entities.User.filter({ email: email });
            if (users.length > 0) {
                existingUser = users[0];
            }
        }

        // 2. Create Connection
        // If user exists, status = accepted (or pending their approval? "There are no sending someone a code without adding them" -> sounds unilateral or accepted)
        // If user does NOT exist, status = pending (invited)
        // But wait, "There are no sending someone a code without adding them as a connection".
        // So we create the connection regardless.

        const inviteCode = existingUser ? null : generateInviteCode();
        const unsubscribeToken = crypto.randomUUID();
        const status = 'accepted'; 
        
        const connectionData = {
            user_id: user.id,
            connected_user_email: email,
            connected_user_id: existingUser ? existingUser.id : null, 
            connected_user_name: (firstName && lastName) ? `${firstName} ${lastName}` : (firstName || email),
            first_name: firstName,
            last_name: lastName,
            mobile_phone: mobilePhone,
            receives_sms_updates: receivesSms,
            status: 'accepted',
            invited: !existingUser, 
            invite_code: inviteCode,
            unsubscribe_token: unsubscribeToken
        };

        const newConnection = await base44.entities.Connection.create(connectionData);

        // 3. Send Email
        if (email) {
            if (existingUser) {
                // Send "New Connection" notification
                const templates = await base44.entities.EmailTemplate.filter({ name: 'new_connection_email' });
                const template = templates.length > 0 ? templates[0] : null;
                
                const origin = req.headers.get("origin") || "https://waldo.app";
                const inviterName = user.full_name || user.email;

                if (template) {
                    let body = template.body;
                    body = body.replaceAll('{{inviter_name}}', inviterName);
                    body = body.replaceAll('{{recipient_name}}', existingUser.full_name || existingUser.email.split('@')[0]);
                    body = body.replaceAll('{{app_url}}', origin);
                    
                    await base44.integrations.Core.SendEmail({
                        to: email,
                        subject: template.subject.replace('{{inviter_name}}', inviterName),
                        body: body,
                        from_name: "Waldo"
                    });
                }
            } else {
                // Send "Invite" email with code
                const templates = await base44.entities.EmailTemplate.filter({ name: 'invite_email' });
                const template = templates.length > 0 ? templates[0] : null;
                
                const origin = req.headers.get("origin") || "https://waldo.app";
                const unsubscribeUrl = `${origin}/Unsubscribe?token=${unsubscribeToken}`;
                const inviterName = user.full_name || user.email;

                let subject = "You've been invited to Waldo";
                let body = `
                    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2>Hello!</h2>
                        <p>${inviterName} has invited you to join Waldo, the app to keep your network updated on where you are in the world.</p>
                        <p><strong>Your Invite Code:</strong></p>
                        <h1 style="font-size: 32px; color: #E53935; letter-spacing: 5px;">${inviteCode}</h1>
                        <p>To accept the invite, go to <a href="${origin}/EnterInviteCode?email=${encodeURIComponent(email)}&code=${inviteCode}">${origin}</a> and enter your code.</p>
                        <br/>
                        <p style="font-size: 12px; color: #888;">
                            Don't want these emails? <a href="${unsubscribeUrl}">Unsubscribe</a>
                        </p>
                    </div>
                `;

                if (template) {
                    body = template.body;
                    body = body.replaceAll('{{inviter_name}}', inviterName);
                    body = body.replaceAll('{{invite_code}}', inviteCode);
                    body = body.replaceAll('{{unsubscribe_url}}', unsubscribeUrl);
                    body = body.replaceAll('{{email}}', email);
                    body = body.replaceAll('{{app_url}}', origin);
                    subject = template.subject;
                }

                await base44.integrations.Core.SendEmail({
                    to: email,
                    subject: subject,
                    body: body,
                    from_name: "Waldo"
                });
            }
        }

        return Response.json({ success: true, connection: newConnection });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});