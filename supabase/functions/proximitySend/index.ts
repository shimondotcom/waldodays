import { getServiceClient, serve } from '../_shared/compat.ts';
import { sendEmailBatch } from '../_shared/email.js';
import { issueMessage } from '../_shared/proximityNewsletter.js';
import { addDays, issueDate } from '../_shared/proximityShared.js';

// Hourly (cron job proximity-send). Sends each city's current issue to its
// confirmed subscribers once it is Thursday 8am or later in that city, until
// the end of Saturday there. Deliveries are recorded per subscriber, so a run
// that stops halfway is picked up by the next one and nobody gets an issue twice.

const SEND_HOUR = 8;
const MAX_PER_RUN = 3000;

/** "YYYY-MM-DD" and hour in the given time zone. */
function localNow(timezone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

serve(async () => {
    const db = getServiceClient();
    const issue = issueDate();
    const { data: guides, error } = await db.from('proximity_guides').select('*').eq('issue_date', issue);
    if (error) return Response.json({ error: error.message }, { status: 500 });

    let sent = 0;
    const report = {};
    for (const guide of guides) {
        if (sent >= MAX_PER_RUN) break;
        const { data: city } = await db.from('proximity_cities').select('*').eq('slug', guide.city_slug).single();
        const local = localNow(city?.timezone);
        const due = local.date <= addDays(issue, 2) && (local.date > issue || (local.date === issue && local.hour >= SEND_HOUR));
        if (!city || !due) continue;

        const [{ data: subs }, { data: done }] = await Promise.all([
            db.from('proximity_subscribers').select('id,email,token').eq('city_slug', city.slug)
                .not('confirmed_date', 'is', null).is('unsubscribed_date', null),
            db.from('proximity_deliveries').select('subscriber_id').eq('guide_id', guide.id),
        ]);
        const already = new Set((done ?? []).map((d) => d.subscriber_id));
        const pending = (subs ?? []).filter((s) => !already.has(s.id)).slice(0, MAX_PER_RUN - sent);

        for (let i = 0; i < pending.length; i += 100) {
            const chunk = pending.slice(i, i + 100);
            try {
                await sendEmailBatch(chunk.map((s) => issueMessage(city, guide, s)));
                await db.from('proximity_deliveries').insert(chunk.map((s) => ({ guide_id: guide.id, subscriber_id: s.id })));
                sent += chunk.length;
                report[city.slug] = (report[city.slug] ?? 0) + chunk.length;
            } catch (e) {
                console.error(`proximitySend ${city.slug}:`, e);
                break; // try this city again next hour
            }
        }
    }
    return Response.json({ success: true, issue, sent, report });
}, { internal: true });
