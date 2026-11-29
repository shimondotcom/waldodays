import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { SITE_URL } from '../_shared/email.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const bodyData = await req.json();
        const email = bodyData.email ? bodyData.email.trim() : null;
        const { firstName, lastName, mobilePhone, receivesSms, visibility = 'connections' } = bodyData;

        console.log(`InviteUser called by ${user.email} for target: ${email}`);

        if (!email && !mobilePhone) {
             return Response.json({ error: 'Email or Phone is required' }, { status: 400 });
        }

        // 1. Check if the user already exists in the system
        let existingUser = null;
        if (email) {
            try {
                const users = await base44.asServiceRole.entities.User.filter({ email: email });
                if (users.length > 0) {
                    existingUser = users[0];
                }
            } catch (e) {
                console.error("Error checking for existing user:", e);
                // Continue without linking existing user if check fails
            }
        }

        // 2. Check for existing connection to avoid duplicates and handle re-invites
        let newConnection;
        const unsubscribeToken = crypto.randomUUID();
        let existingConnection = null;
        
        try {
            // Check if we already have a connection with this email
            if (email) {
                const connections = await base44.entities.Connection.filter({ 
                    user_id: user.id,
                    connected_user_email: email 
                });
                if (connections.length > 0) {
                    existingConnection = connections[0];
                }
            }
        } catch (e) {
            console.error("Error checking for existing connection:", e);
        }

        const connectionData = {
            user_id: user.id,
            connected_user_email: email,
            connected_user_id: existingUser ? existingUser.id : null, 
            connected_user_name: (firstName && lastName) ? `${firstName} ${lastName}` : (firstName || email || mobilePhone || "Unknown"),
            first_name: firstName,
            last_name: lastName,
            mobile_phone: mobilePhone,
            receives_sms_updates: receivesSms,
            status: 'accepted',
            invited: true,
            visibility: visibility,
            unsubscribe_token: unsubscribeToken // Refresh token on re-invite
        };

        if (existingConnection) {
            // Update existing connection
            newConnection = await base44.entities.Connection.update(existingConnection.id, connectionData);
        } else {
            // Create new connection
            newConnection = await base44.entities.Connection.create(connectionData);
        }

            // 3. Send Email
            let emailSent = false;
            let emailFailureMessage = null;
            if (email) {
                try {
                    // Send "Invite" email with link to home
                    // Use service role to ensure we can fetch templates regardless of user permissions
                    const templates = await base44.asServiceRole.entities.EmailTemplate.filter({ name: 'invite_email' });
                    const template = templates.length > 0 ? templates[0] : null;

                    const origin = req.headers.get("origin") || SITE_URL;
                    const unsubscribeUrl = `${origin}/Unsubscribe?token=${unsubscribeToken}`;
                    const inviterName = user.display_name || user.full_name || user.email;

                    let subject = `${inviterName} is sharing their location with you on Waldo`;
                    let body = `
                        <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;">Hey ${firstName || 'there'} 👋</h2>
                        <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 12px;"><strong>${inviterName}</strong> has added you as a connection on Waldo and will be sharing their location updates with you going forward.</p>
                        <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px;">You'll receive an email whenever they arrive somewhere new — no app required on your end.</p>
                        <hr style="border:none;border-top:1px solid #f3f4f6;margin:24px 0;" />
                        <p style="color:#374151;font-size:15px;font-weight:600;margin:0 0 8px;">What is Waldo?</p>
                        <p style="color:#6b7280;font-size:14px;line-height:1.7;margin:0 0 24px;">Waldo is a privacy-first location-sharing service — think of it like a travel journal your network can follow. Unlike location-tracking apps, Waldo only shares the city you're in, and only when <em>you</em> choose to update it. No real-time tracking, no background access to your device.</p>
                        <p style="margin:28px 0;text-align:left;">
                            <a href="${origin}" style="background-color:#E53935;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;font-weight:bold;display:inline-block;">
                                Learn more about Waldo
                            </a>
                        </p>
                        <p style="font-size:12px;color:#9ca3af;margin-top:24px;">
                            Don't want these emails? <a href="${unsubscribeUrl}" style="color:#9ca3af;">Unsubscribe</a>
                        </p>
                    `;

                    if (template) {
                        console.log("Using email template:", template.name);
                        body = template.body;
                        body = body.replaceAll('{{inviter_name}}', inviterName);
                        body = body.replaceAll('{{recipient_name}}', firstName || 'there');
                        body = body.replaceAll('{{unsubscribe_url}}', unsubscribeUrl);
                        body = body.replaceAll('{{email}}', email);
                        body = body.replaceAll('{{app_url}}', origin);
                        
                        subject = template.subject;
                        subject = subject.replaceAll('{{inviter_name}}', inviterName);
                        subject = subject.replaceAll('{{recipient_name}}', firstName || 'there');
                    } else {
                        console.log("No email template found, using default.");
                    }

                    console.log(`Sending email to ${email} from ${inviterName}`);
                    const res = await base44.functions.invoke('sendEmailResend', {
                        to: email,
                        subject: subject,
                        html: body,
                        from_name: "Waldo"
                    });
                    
                    if (res.data && res.data.error) {
                        throw new Error(res.data.error);
                    }
                    
                    console.log("Email sent successfully");
                    emailSent = true;
            } catch (emailError) {
                console.error("Failed to send invite email:", emailError);
                emailFailureMessage = emailError.message;
                // We don't fail the request if email sending fails, but we log it
            }
        }

        return Response.json({ 
            success: true, 
            connection: newConnection,
            emailSent: emailSent,
            emailFailureMessage: emailFailureMessage,
            message: emailSent ? "User invited successfully" : `Connection added, but invite email failed to send: ${emailFailureMessage || 'Unknown error'}`
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
