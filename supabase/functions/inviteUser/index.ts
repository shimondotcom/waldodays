import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { escapeHtml, renderStoredTemplate, sendEmail, SITE_URL } from '../_shared/email.js';
import { greetingName } from '../_shared/emailTemplates.js';
import { senderFor, senderOptions } from '../_shared/customDomains.ts';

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

        // They opted out of this person's updates from an earlier invite
        // (unsubscribeConnection): don't add or email them again.
        if (email) {
            const { data: optOut, error: optOutError } = await getServiceClient()
                .from('connection_opt_outs')
                .select('email')
                .eq('user_id', user.id)
                .eq('email', email.toLowerCase())
                .maybeSingle();
            if (optOutError) console.error('Could not check opt-outs:', optOutError);
            if (optOut) {
                return Response.json({
                    error: `${email} asked not to get your updates, so Waldo won't add them again.`,
                    optedOut: true,
                }, { status: 409 });
            }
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
            // On Resend's do-not-send list (email_suppressions): the trigger has
            // already marked the connection, and an invite would just bounce.
            const unreachable = !!email && newConnection?.email_status && newConnection.email_status !== 'ok';
            if (unreachable) {
                emailFailureMessage = newConnection.email_status === 'bounced'
                    ? "an earlier email to this address bounced. Check it's right."
                    : 'this address reported Waldo emails as spam.';
            }
            if (email && !unreachable) {
                try {
                    // Only links back to this site: the Origin header is caller-controlled.
                    const origin = SITE_URL;
                    // Waldo Pro: from the inviter's own domain, links on it.
                    const sender = await senderFor(user);
                    const unsubscribeUrl = `${sender.siteUrl}/Unsubscribe?token=${unsubscribeToken}`;
                    const inviterName = user.display_name || user.full_name || user.email;

                    const { subject, html } = await renderStoredTemplate(base44.asServiceRole.entities, 'invite_email', {
                        inviter_name: inviterName,
                        recipient_name: greetingName(firstName, email) || 'there',
                        unsubscribe_url: unsubscribeUrl,
                        email,
                        app_url: origin,
                    });

                    console.log(`Sending invite email to ${email} from ${inviterName}`);
                    await sendEmail(email, subject, html, sender.fromName, {
                        ...senderOptions(sender),
                        campaign: 'invite',
                        replyTo: user.email,
                        preheader: `You'll get photos from ${inviterName}'s week, straight to your inbox.`,
                        unsubscribeUrl,
                        reason: `You're getting this because ${escapeHtml(inviterName)} added you as a connection on Waldo.`,
                    });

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
            unreachable,
            message: emailSent ? "User invited successfully"
                : unreachable ? `Added, but Waldo can't email them: ${emailFailureMessage}`
                : `Connection added, but invite email failed to send: ${emailFailureMessage || 'Unknown error'}`
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
