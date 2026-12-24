// Scheduled daily (06:00 UTC, see 20261129000003_jobs.sql). Two reminders:
//  1. On the last day of a stay with no next stop yet: "Where next?"
//  2. Three days after a stay ended, still with nothing newer: "Where are you now?"
// Before either goes out, the person's Google Calendar (if connected) is
// synced, and if the next trip turns up there the email is skipped.
import { createClientFromRequest, getServiceClient, serve } from '../_shared/compat.ts';
import { renderStoredTemplate, sendEmail, SITE_URL } from '../_shared/email.js';
import { emailTranslator } from '../_shared/emailTranslator.js';
import { syncConnection } from '../_shared/googleCalendar.ts';

const FOLLOW_UP_AFTER_DAYS = 3;
// Trips that ended longer ago than this never get the follow-up (so a backlog
// isn't emailed all at once if the job was down for a while).
const FOLLOW_UP_WINDOW_DAYS = 4;

const dayStr = (offsetDays: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().split('T')[0];
};

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const entities = base44.asServiceRole.entities;
        const db = getServiceClient();

        const users = new Map();
        const userFor = async (email: string) => {
            if (!users.has(email)) {
                const rows = await entities.User.filter({ email });
                users.set(email, rows[0] || null);
            }
            return users.get(email);
        };

        // Does this person have a trip that starts when (or after) this one ends?
        const hasNextTrip = async (event) => {
            const theirs = await entities.LocationEvent.filter({ created_by: event.created_by });
            return theirs.some((loc) => loc.id !== event.id && loc.start_date >= event.end_date);
        };

        // Calendar connection for this person, if one is working.
        const connections = new Map();
        const connectionFor = async (user) => {
            if (!user?.id) return null;
            if (!connections.has(user.id)) {
                const { data } = await db.from('calendar_connections')
                    .select('*').eq('user_id', user.id).neq('status', 'revoked').limit(1);
                connections.set(user.id, { conn: data?.[0] || null, synced: false });
            }
            return connections.get(user.id);
        };

        // Look for the next trip, syncing their Google Calendar (once per run)
        // before giving up.
        const findNextTrip = async (event, user) => {
            if (await hasNextTrip(event)) return true;
            const entry = await connectionFor(user);
            if (!entry?.conn || entry.synced) return false;
            entry.synced = true;
            try {
                await syncConnection(db, entry.conn);
            } catch (err) {
                console.error(`[checkEndingTrips] calendar sync failed for ${user.id}:`, err.message);
                return false;
            }
            const found = await hasNextTrip(event);
            if (found) console.log(`Next trip for ${event.created_by} found in Google Calendar`);
            return found;
        };

        const nameOf = (user, email) => user?.display_name || user?.full_name || email;
        const firstNameOf = (user) => String(user?.display_name || user?.full_name || '').trim().split(/\s+/)[0];
        const usable = (user) => !user || (!user.deleted && !user.disabled);

        // 1. Stays ending today ------------------------------------------------
        const expiringToday = await entities.LocationEvent.filter({ end_date: dayStr(0), reminder_sent: false });
        let remindersSent = 0;

        for (const event of expiringToday || []) {
            const userEmail = event.created_by;

            // Trips from Google Calendar end when the calendar says so; the next
            // one arrives from the calendar too, so there's nothing to ask today.
            if (event.source === 'google_calendar') {
                await entities.LocationEvent.update(event.id, { reminder_sent: true });
                continue;
            }

            // A stay at home that the calendar sync keeps running up to today
            // (nothing says you've left): it isn't ending, so nothing to ask.
            if (event.calendar_extension?.home) continue;

            const user = await userFor(userEmail);
            if (!usable(user) || await findNextTrip(event, user)) {
                await entities.LocationEvent.update(event.id, { reminder_sent: true });
                continue;
            }

            const translator = emailTranslator(user?.language);
            const { t } = translator;
            const { subject, html } = await renderStoredTemplate(entities, 'location_expiry_reminder', {
                user_name: nameOf(user, userEmail),
                first_name: firstNameOf(user) || t('traveller'),
                city: event.city || '',
                url: `${SITE_URL}/Location`,
            }, translator);
            await sendEmail(userEmail, subject, html, 'Waldo', {
                translator,
                preheader: t('Add your next stop so your people know where you are.'),
                reason: t("You're getting this because you have a Waldo account."),
            });
            await entities.LocationEvent.update(event.id, { reminder_sent: true });
            remindersSent++;
            console.log(`Reminder sent to ${userEmail} for location in ${event.city}`);
        }

        // 2. Stays that ended 3 days ago with nothing newer ---------------------
        const { data: ended, error } = await db.from('location_events')
            .select('*')
            .eq('reminder_followup_sent', false)
            .lte('end_date', dayStr(-FOLLOW_UP_AFTER_DAYS))
            .gte('end_date', dayStr(-(FOLLOW_UP_AFTER_DAYS + FOLLOW_UP_WINDOW_DAYS)));
        if (error) throw new Error(`Follow-up query failed: ${error.message}`);

        // Only someone's most recent stay matters; older ones are just marked.
        const latestByUser = new Map();
        for (const event of ended || []) {
            const prev = latestByUser.get(event.created_by);
            if (!prev || event.end_date > prev.end_date) latestByUser.set(event.created_by, event);
        }

        let followUpsSent = 0;
        for (const event of ended || []) {
            const userEmail = event.created_by;
            const markDone = () => entities.LocationEvent.update(event.id, { reminder_followup_sent: true });

            if (latestByUser.get(userEmail)?.id !== event.id) { await markDone(); continue; }

            const user = await userFor(userEmail);
            if (!usable(user) || await findNextTrip(event, user)) { await markDone(); continue; }

            const calendar = await connectionFor(user);
            const translator = emailTranslator(user?.language);
            const { t } = translator;
            const { subject, html } = await renderStoredTemplate(entities, 'location_followup_reminder', {
                user_name: nameOf(user, userEmail),
                first_name: firstNameOf(user) || t('traveller'),
                city: event.city || '',
                end_date: translator.formatDate(event.end_date, 'longDay', 'UTC'),
                url: `${SITE_URL}/Location`,
                calendar_tip: calendar?.conn ? '' : 'yes',
            }, translator);
            await sendEmail(userEmail, subject, html, 'Waldo', {
                translator,
                preheader: t('Add where you are so your people can find you.'),
                reason: t("You're getting this because you have a Waldo account."),
            });
            await markDone();
            followUpsSent++;
            console.log(`Follow-up sent to ${userEmail} for stay in ${event.city}`);
        }

        return Response.json({ success: true, remindersSent, followUpsSent });

    } catch (error) {
        console.error('checkEndingTrips error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
}, { internal: true });
