import { getServiceClient, serve } from '../_shared/compat.ts';

// Public: one-click unsubscribe from a Proximity city newsletter (link in every issue).
serve(async (req) => {
    try {
        const db = getServiceClient();
        const { token } = await req.json().catch(() => ({}));
        if (!token || typeof token !== 'string') return Response.json({ error: 'This link is invalid.' }, { status: 400 });
        const { data: sub } = await db.from('proximity_subscribers').select('id,city_slug,unsubscribed_date').eq('token', token).maybeSingle();
        if (!sub) return Response.json({ error: 'This link is invalid.' }, { status: 404 });
        if (!sub.unsubscribed_date) {
            await db.from('proximity_subscribers').update({ unsubscribed_date: new Date().toISOString() }).eq('id', sub.id);
        }
        const { data: city } = await db.from('proximity_cities').select('slug,name').eq('slug', sub.city_slug).single();
        return Response.json({ success: true, city });
    } catch (error) {
        console.error('proximityUnsubscribe:', error);
        return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
});
