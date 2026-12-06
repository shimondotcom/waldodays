import { getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { proximityConfirmEmail } from '../_shared/emailTemplates.js';
import { clientIp, isEmail, isSlug, newToken } from '../_shared/proximityDb.js';
import { verifyTurnstile } from '../_shared/turnstile.ts';

// Public: sign up for a city's Proximity newsletter, step 1 of 2 (double opt-in).
// Stores the request and emails a confirmation link (step 2: proximityConfirm).
// The response is the same whether or not the address was already subscribed.

const LIMITS = { perIpPerHour: 10, perEmailPerDay: 5, resendAfterMinutes: 10 };
const PENDING = { success: true, pending: true };

serve(async (req) => {
    try {
        const db = getServiceClient();
        const body = await req.json().catch(() => ({}));
        const slug = String(body.slug || '');
        const email = String(body.email || '').trim().toLowerCase();
        if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email address.' }, { status: 400 });
        if (!isSlug(slug)) return Response.json({ error: 'Pick a city first.' }, { status: 400 });
        // Bots fill the hidden "website" field: answer as if it worked and send nothing.
        if (body.website) return Response.json(PENDING);
        if (!(await verifyTurnstile(body.captchaToken, clientIp(req)))) {
            return Response.json({ error: "We couldn't check that you're not a bot. Please reload the page and try again." }, { status: 400 });
        }

        const { data: city } = await db.from('proximity_cities').select('slug,name').eq('slug', slug).maybeSingle();
        if (!city) return Response.json({ error: 'Pick a city first.' }, { status: 400 });

        const ip = clientIp(req);
        const hourAgo = new Date(Date.now() - 3600_000).toISOString();
        const dayAgo = new Date(Date.now() - 86400_000).toISOString();
        if (ip) {
            const { count } = await db.from('proximity_subscribers').select('id', { count: 'exact', head: true })
                .eq('ip', ip).gte('created_date', hourAgo);
            if ((count ?? 0) >= LIMITS.perIpPerHour) {
                return Response.json({ error: 'Too many sign-ups from here. Please try again later.' }, { status: 429 });
            }
        }
        const { count: emailCount } = await db.from('proximity_subscribers').select('id', { count: 'exact', head: true })
            .eq('email', email).gte('confirm_sent_date', dayAgo);
        if ((emailCount ?? 0) >= LIMITS.perEmailPerDay) return Response.json(PENDING);

        const { data: existing } = await db.from('proximity_subscribers').select('*')
            .eq('email', email).eq('city_slug', slug).maybeSingle();

        let token;
        if (!existing) {
            token = newToken();
            const { error } = await db.from('proximity_subscribers').insert({ email, city_slug: slug, token, ip });
            if (error) throw new Error(error.message);
        } else if (existing.confirmed_date && !existing.unsubscribed_date) {
            return Response.json(PENDING); // already subscribed
        } else {
            const recentlySent = existing.confirm_sent_date
                && Date.now() - Date.parse(existing.confirm_sent_date) < LIMITS.resendAfterMinutes * 60_000;
            if (recentlySent) return Response.json(PENDING);
            token = newToken();
            const { error } = await db.from('proximity_subscribers')
                .update({ token, ip, created_date: new Date().toISOString(), confirmed_date: null, unsubscribed_date: null })
                .eq('id', existing.id);
            if (error) throw new Error(error.message);
        }

        const confirmUrl = `${SITE_URL}/proximity/confirm?token=${token}`;
        const { subject, html, preheader } = proximityConfirmEmail({ cityName: city.name, confirmUrl });
        await sendEmail(email, subject, html, 'Proximity by Waldo', {
            campaign: 'proximity_confirm',
            preheader,
            reason: `You're getting this because someone entered this address on waldo.community/proximity/${slug}.`,
        });
        await db.from('proximity_subscribers').update({ confirm_sent_date: new Date().toISOString() }).eq('token', token);
        return Response.json(PENDING);
    } catch (error) {
        console.error('proximitySubscribe:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
