// Builds one Proximity issue email for one subscriber (used by proximitySend
// and by proximityConfirm for the welcome issue).
import { SITE_URL } from './email.js';
import { proximityIssueEmail } from './emailTemplates.js';
import { cityPath, formatPeriod, groupItems, waldoSignupUrl } from './proximityShared.js';

export function issueMessage(city, guide, subscriber, { welcome = false } = {}) {
    const { subject, html, preheader } = proximityIssueEmail({
        city,
        guide,
        sections: groupItems(guide.items),
        period: formatPeriod(guide.period_start, guide.period_end),
        guideUrl: `${SITE_URL}${cityPath(city.slug)}`,
        signupUrl: waldoSignupUrl(SITE_URL, city.slug, 'email'),
        welcome,
    });
    return {
        to: subscriber.email,
        subject,
        html,
        fromName: 'Proximity by Waldo',
        options: {
            campaign: 'proximity',
            preheader,
            unsubscribeUrl: `${SITE_URL}/proximity/unsubscribe?token=${subscriber.token}`,
            reason: `You're getting this because you subscribed to Proximity ${city.name}.`,
        },
    };
}
