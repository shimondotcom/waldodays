// Renders every Waldo email with sample data into .email-previews/ (one HTML
// file per email plus index.html) so the design can be checked in a browser.
//   node scripts/preview-emails.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fillTemplate, renderLayout } from '../supabase/functions/_shared/emailLayout.js';
import {
  DEFAULT_TEMPLATES, digestEmail, formatDateRange, formatDuration, confirmFollowEmail, newFollowerEmail, proximityEmail,
  proximityConfirmEmail, proximityIssueEmail, photoUpdateEmail, weeklyReminderEmail,
  groupInviteEmail, groupRequestEmail, groupApprovedEmail, customDomainLiveEmail,
} from '../supabase/functions/_shared/emailTemplates.js';
import { formatPeriod, groupItems, waldoSignupUrl } from '../supabase/functions/_shared/proximityShared.js';

const SITE = 'https://waldo.community';
const dir = fileURLToPath(new URL('../.email-previews/', import.meta.url));
mkdirSync(dir, { recursive: true });

const sample = {
  recipient_name: 'Sam',
  user_name: 'Maya Cohen',
  first_name: 'Maya',
  inviter_name: 'Maya Cohen',
  requester_name: 'Maya Cohen',
  friend_first_name: 'Sam',
  city: 'Lisbon',
  country: 'Portugal',
  date_range: formatDateRange('2026-06-01', '2026-06-07'),
  duration: formatDuration('2026-06-01', '2026-06-07'),
  url: `${SITE}/u/maya`,
  submit_url: `${SITE}/friend-location?token=example`,
  app_url: SITE,
  email: 'sam@example.com',
  unsubscribe_url: `${SITE}/Unsubscribe?token=example`,
  image_url: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=1024&q=70',
};

const emails = [];
for (const [name, t] of Object.entries(DEFAULT_TEMPLATES)) {
  emails.push({ name, subject: fillTemplate(t.subject, sample, { escape: false }), html: fillTemplate(t.body, sample), unsubscribe: !['location_expiry_reminder', 'home_base_request', 'where_are_you_request'].includes(name) });
}
const items = [
  { name: 'Maya Cohen', city: 'Lisbon', country: 'Portugal', start_date: '2026-06-01', end_date: '2026-06-07' },
  { name: 'Jonah', city: 'Tokyo', country: 'Japan', start_date: '2026-05-30', end_date: null },
  { name: 'Ana <script>', city: 'New York', country: 'United States', start_date: '2026-05-28', end_date: '2026-06-02' },
];
emails.push({ name: 'daily_digest', ...digestEmail({ period: 'daily', recipientName: 'Sam Lee', items, siteUrl: SITE }) });
emails.push({ name: 'weekly_digest', ...digestEmail({ period: 'weekly', recipientName: 'Sam Lee', items, siteUrl: SITE }) });
emails.push({ name: 'proximity', ...proximityEmail({ recipientName: 'Sam Lee', otherName: 'Maya Cohen', city: 'Lisbon', country: 'Portugal', siteUrl: SITE }) });
emails.push({ name: 'confirm_follow', ...confirmFollowEmail({ ownerName: 'Maya Cohen', confirmUrl: `${SITE}/follow/confirm?token=example` }) });
const pick = (category, title, when, venue, neighborhood, price, description) => ({
  category, title, when, venue, neighborhood, price, description, url: 'https://example.com/event', source_name: 'Sample Source', source_url: 'https://example.com/source',
});
const sampleGuide = {
  period_start: '2026-12-03', period_end: '2026-12-09',
  headline: 'A rooftop jazz night, a midnight bakery pop-up and the first big winter market',
  intro: 'Winter finally showed up, which in Tel Aviv means 21 degrees and everyone acting like it is a blizzard. Here is how to spend it.',
  items: [
    pick('events', 'Sample Rooftop Jazz Session', 'Thu Dec 3, 9pm', 'Sample Rooftop', 'Florentin', '₪60', 'A trio plays standards above the rooftops while the bar pours natural wine. Get there early for the corner with the view.'),
    pick('events', 'Sample Winter Night Market <script>', 'Fri–Sat', 'Sample Port Hangar', 'Namal', 'Free', 'Forty local makers and a mulled-wine stand that understands the assignment.'),
    pick('eat_drink', 'Sample Midnight Bakery Pop-up', 'Thu–Sat, 11pm–3am', 'Sample Bakery', 'Neve Tzedek', '', 'Croissants out of the oven at midnight, for the people walking home from somewhere.'),
    pick('hidden_gem', 'Sample Listening Bar', 'All week', 'Sample Bar', 'Allenby', '$$', 'Eight seats, one turntable, and a bartender who will judge your request kindly.'),
  ],
};
const sampleCity = { slug: 'tel-aviv', name: 'Tel Aviv' };
emails.push({ name: 'proximity_confirm', ...proximityConfirmEmail({ cityName: 'Tel Aviv', confirmUrl: `${SITE}/proximity/confirm?token=example` }) });
emails.push({ name: 'proximity_issue', unsubscribe: true, ...proximityIssueEmail({
  city: sampleCity, guide: sampleGuide, sections: groupItems(sampleGuide.items), period: formatPeriod(sampleGuide.period_start, sampleGuide.period_end),
  guideUrl: `${SITE}/proximity/tel-aviv`, signupUrl: waldoSignupUrl(SITE, 'tel-aviv', 'email'), welcome: true,
}) });
emails.push({ name: 'photo_update', unsubscribe: true, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Sam', profileUrl: `${SITE}/u/maya`,
  caption: 'What a week. Finally made it to the beach on Tuesday, and Noa\'s birthday dinner went until 2am.\nMiss you all <3',
  images: [sample.image_url, 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1024&q=70'],
  replyTo: 'maya@example.com',
}) });
emails.push({ name: 'photo_update_to_waldo_user', unsubscribe: true, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Sam', profileUrl: `${SITE}/u/maya`, caption: 'Quick one from the beach.',
  images: [sample.image_url], replyTo: 'maya@example.com', isWaldoUser: true, updatesUrl: 'https://waldo.community/Updates',
}) });
emails.push({ name: 'photo_update_nudge', unsubscribe: true, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Sam', caption: '', images: [sample.image_url], kind: 'nudge',
}) });
emails.push({ name: 'weekly_reminder', unsubscribe: true, ...weeklyReminderEmail({
  firstName: 'Maya', recipientCount: 184, lastPost: { recipient_count: 184, seen: 141 }, siteUrl: SITE,
}) });
emails.push({ name: 'weekly_reminder_no_people', unsubscribe: true, ...weeklyReminderEmail({
  firstName: 'Maya', recipientCount: 0, lastPost: null, siteUrl: SITE,
}) });
emails.push({ name: 'group_invite', ...groupInviteEmail({
  inviterName: 'Maya Cohen', groupName: 'MHHS Class of 2003', groupIcon: sample.image_url,
  description: 'Everyone from the class of 2003. Share what you are up to before the 25th reunion.',
  memberCount: 28, note: "Hey! We're getting the old crew together here before the reunion.",
  joinUrl: `${SITE}/g/mhhs-class-of-2003?invite=example`,
}) });
emails.push({ name: 'group_request', ...groupRequestEmail({
  requesterName: 'Sam Levi', groupName: 'MHHS Class of 2003', message: 'Hi, I was in Mr. Smith\'s homeroom.',
  reviewUrl: `${SITE}/g/mhhs-class-of-2003?tab=members`, pendingCount: 3,
}) });
emails.push({ name: 'group_approved', ...groupApprovedEmail({
  groupName: 'MHHS Class of 2003', groupIcon: sample.image_url, groupUrl: `${SITE}/g/mhhs-class-of-2003`,
}) });
// Waldo Pro: the same photo update, sent from the person's own domain.
const PRO_SITE = 'https://updates.mayacohen.com';
emails.push({ name: 'photo_update_own_domain', unsubscribe: true, brand: { name: 'Maya Cohen', url: `${PRO_SITE}/` }, unsubscribeUrl: `${PRO_SITE}/Unsubscribe?token=example`, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Sam', profileUrl: `${PRO_SITE}/`,
  caption: 'What a week. Finally made it to the beach on Tuesday.',
  images: [sample.image_url], replyTo: 'maya@example.com',
}) });
emails.push({ name: 'custom_domain_live', ...customDomainLiveEmail({
  firstName: 'Maya', domain: 'updates.mayacohen.com', fromAddress: 'hello@updates.mayacohen.com', siteUrl: SITE,
}) });
emails.push({ name: 'new_follower', ...newFollowerEmail({ subscriberEmail: 'sam@example.com', siteUrl: SITE }) });

for (const e of emails) {
  const html = renderLayout(e.html, {
    siteUrl: SITE,
    preheader: e.preheader,
    unsubscribeUrl: e.unsubscribe ? (e.unsubscribeUrl || sample.unsubscribe_url) : undefined,
    brand: e.brand,
    reason: "You're getting this because Maya Cohen shares their travels with you on Waldo.",
  });
  writeFileSync(`${dir}${e.name}.html`, html);
}
writeFileSync(`${dir}index.html`, `<!doctype html><meta charset="utf-8"><title>Waldo emails</title><ul>${emails
  .map((e) => `<li><a href="${e.name}.html">${e.name}</a>: ${e.subject.replace(/</g, '&lt;')}</li>`)
  .join('')}</ul>`);
console.log(`wrote ${emails.length} previews to ${dir}`);
