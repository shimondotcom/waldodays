import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { confirmFollowEmail } from '../_shared/emailTemplates.js';
import { emailTranslator } from '../_shared/emailTranslator.js';

// "Follow this traveler" on a public profile, step 1 of 2.
// Nothing is added yet: we store a pending request and email a confirmation link
// (step 2 is confirmFollow). Responses never reveal whether the email or profile
// exists, and requests are rate limited per email address, per IP and per profile.

const LIMITS = {
    perEmailPerDay: 3,
    perIpPerHour: 10,
    perOwnerPerDay: 50,
};

const isEmail = (s) => typeof s === 'string' && s.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(s);

function newToken() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const PENDING = { success: true, pending: true };

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const db = getServiceClient();
        const body = await req.json();
        const profileId = typeof body.profile_id === 'string' ? body.profile_id.trim() : '';
        const subEmail = String(body.subscriberEmail || '').trim().toLowerCase();

        if (!profileId) {
            return Response.json({ error: 'profile_id is required' }, { status: 400 });
        }
        if (!isEmail(subEmail)) {
            return Response.json({ error: 'Please enter a valid email address.' }, { status: 400 });
        }

        const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
        const hourAgo = new Date(Date.now() - 3600_000).toISOString();
        const dayAgo = new Date(Date.now() - 86400_000).toISOString();

        if (ip) {
            const { count } = await db.from('follow_requests').select('id', { count: 'exact', head: true })
                .eq('ip', ip).gte('created_date', hourAgo);
            if ((count ?? 0) >= LIMITS.perIpPerHour) {
                return Response.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
            }
        }

        // Find the profile owner by username, then by profile_id (same as the public profile page).
        let owners = await base44.asServiceRole.entities.User.filter({ username: profileId });
        if (!owners.length) owners = await base44.asServiceRole.entities.User.filter({ profile_id: profileId });
        const owner = owners.find((u) => !u.deleted);
        if (!owner) return Response.json(PENDING);

        const { count: emailCount } = await db.from('follow_requests').select('id', { count: 'exact', head: true })
            .eq('email', subEmail).gte('created_date', dayAgo);
        const { count: ownerCount } = await db.from('follow_requests').select('id', { count: 'exact', head: true })
            .eq('owner_id', owner.id).gte('created_date', dayAgo);
        if ((emailCount ?? 0) >= LIMITS.perEmailPerDay || (ownerCount ?? 0) >= LIMITS.perOwnerPerDay) {
            return Response.json(PENDING);
        }

        // Already following: nothing to confirm, and no email sent.
        const existing = await base44.asServiceRole.entities.Connection.filter({
            user_id: owner.id,
            connected_user_email: subEmail,
        });
        if (existing.length) return Response.json(PENDING);

        const token = newToken();
        const { error: insertError } = await db.from('follow_requests').insert({ owner_id: owner.id, email: subEmail, token, ip });
        if (insertError) throw new Error(insertError.message);

        // The language the profile page was read in.
        const translator = emailTranslator(body.language);
        const { t } = translator;
        const ownerName = owner.display_name || owner.full_name || t('a Waldo traveler');
        const confirmUrl = `${SITE_URL}/follow/confirm?token=${token}`;
        const { subject, html, preheader } = confirmFollowEmail({ ownerName, confirmUrl, translator });
        await sendEmail(subEmail, subject, html, 'Waldo', {
            translator,
            preheader,
            reason: t("You're getting this because someone entered this address on a Waldo profile."),
        });

        return Response.json(PENDING);
    } catch (error) {
        console.error('subscribeToProfile error:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
