import { getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmail } from '../_shared/email.js';
import { issueMessage } from '../_shared/proximityNewsletter.js';

// Public: Proximity sign-up, step 2 of 2. The subscriber clicked the link in the
// confirmation email. Confirms them and sends the current issue right away.

const LINK_VALID_DAYS = 7;

serve(async (req) => {
    try {
        const db = getServiceClient();
        const { token } = await req.json().catch(() => ({}));
        if (!token || typeof token !== 'string') return Response.json({ error: 'This link is invalid.' }, { status: 400 });

        const { data: sub } = await db.from('proximity_subscribers').select('*').eq('token', token).maybeSingle();
        if (!sub) return Response.json({ error: 'This link is invalid or has expired.' }, { status: 404 });
        const { data: city } = await db.from('proximity_cities').select('slug,name,country,country_code,region').eq('slug', sub.city_slug).single();
        const cityInfo = { slug: city.slug, name: city.name };

        if (sub.confirmed_date && !sub.unsubscribed_date) return Response.json({ success: true, city: cityInfo, already: true });
        if (Date.now() - Date.parse(sub.created_date) > LINK_VALID_DAYS * 86400_000) {
            return Response.json({ error: 'This link has expired. Please sign up again.', city: cityInfo }, { status: 410 });
        }

        const { error } = await db.from('proximity_subscribers')
            .update({ confirmed_date: new Date().toISOString(), unsubscribed_date: null }).eq('id', sub.id);
        if (error) throw new Error(error.message);

        // Welcome: the latest issue, if there is one and they haven't had it.
        const { data: guides } = await db.from('proximity_guides').select('*').eq('city_slug', city.slug)
            .order('issue_date', { ascending: false }).limit(1);
        const guide = guides?.[0];
        if (guide) {
            const { data: delivered } = await db.from('proximity_deliveries').select('guide_id')
                .eq('guide_id', guide.id).eq('subscriber_id', sub.id).maybeSingle();
            if (!delivered) {
                try {
                    const m = issueMessage(city, guide, sub, { welcome: true });
                    await sendEmail(m.to, m.subject, m.html, m.fromName, m.options);
                    await db.from('proximity_deliveries').insert({ guide_id: guide.id, subscriber_id: sub.id });
                } catch (e) {
                    console.error('proximityConfirm: welcome issue failed:', e);
                }
            }
        }
        return Response.json({ success: true, city: cityInfo });
    } catch (error) {
        console.error('proximityConfirm:', error);
        return Response.json({ error: 'Something went wrong. Please try the link again.' }, { status: 500 });
    }
});
