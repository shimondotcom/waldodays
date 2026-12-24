// Renders every Waldo email with sample data into .email-previews/ (one HTML
// file per email plus index.html) so the design can be checked in a browser.
//   node scripts/preview-emails.mjs [language code]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fillTemplate, renderLayout } from '../supabase/functions/_shared/emailLayout.js';
import {
  digestEmail, emailTemplates, limitAlertEmail, formatDateRange, formatDuration, confirmFollowEmail, followRequestEmail, proximityEmail,
  photoUpdateEmail, weeklyReminderEmail,
} from '../supabase/functions/_shared/emailTemplates.js';
import { emailTranslator } from '../supabase/functions/_shared/emailTranslator.js';
import { alertLine } from '../src/lib/limitAlerts.js';

const SITE = 'https://waldodays.com';
const dir = fileURLToPath(new URL('../.email-previews/', import.meta.url));
const translator = emailTranslator(process.argv[2]);
mkdirSync(dir, { recursive: true });

const sample = {
  recipient_name: 'Miguel',
  user_name: 'Maya Cohen',
  first_name: 'Maya',
  end_date: translator.formatDate('2026-06-07', 'longDay', 'UTC'),
  calendar_tip: 'yes',
  inviter_name: 'Maya Cohen',
  inviter_first_name: 'Maya',
  signup_url: `${SITE}/login?mode=signup`,
  requester_name: 'Maya Cohen',
  friend_first_name: 'Miguel',
  city: 'Lisbon',
  country: translator.countryName('PT', 'Portugal'),
  date_range: formatDateRange('2026-06-01', '2026-06-07', translator),
  duration: formatDuration('2026-06-01', '2026-06-07', translator),
  url: `${SITE}/u/maya`,
  submit_url: `${SITE}/friend-location?token=example`,
  app_url: SITE,
  email: 'miguel@example.com',
  unsubscribe_url: `${SITE}/Unsubscribe?token=example`,
  image_url: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=1024&q=70',
};

const emails = [];
for (const [name, t] of Object.entries(emailTemplates(translator))) {
  emails.push({ name, subject: fillTemplate(t.subject, sample, { escape: false }), html: fillTemplate(t.body, sample), unsubscribe: !['location_expiry_reminder', 'home_base_request', 'where_are_you_request'].includes(name) });
}
const items = [
  { name: 'Maya Cohen', city: 'Lisbon', country: 'Portugal', start_date: '2026-06-01', end_date: '2026-06-07' },
  { name: 'Jonah', city: 'Tokyo', country: 'Japan', start_date: '2026-05-30', end_date: null },
  { name: 'Ana <script>', city: 'New York', country: 'United States', start_date: '2026-05-28', end_date: '2026-06-02' },
];
emails.push({ name: 'daily_digest', ...digestEmail({ period: 'daily', recipientName: 'Miguel Rivera', items, siteUrl: SITE }) });
emails.push({ name: 'weekly_digest', ...digestEmail({ period: 'weekly', recipientName: 'Miguel Rivera', items, siteUrl: SITE }) });
emails.push({ name: 'proximity', ...proximityEmail({ recipientName: 'Miguel Rivera', otherName: 'Maya Cohen', city: 'Lisbon', country: sample.country, siteUrl: SITE, translator }) });
emails.push({ name: 'confirm_follow', ...confirmFollowEmail({ ownerName: 'Maya Cohen', confirmUrl: `${SITE}/follow/confirm?token=example`, translator }) });
emails.push({ name: 'photo_update', unsubscribe: true, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Miguel', profileUrl: `${SITE}/u/maya`,
  caption: 'What a week. Finally made it to the beach on Tuesday, and Noa\'s birthday dinner went until 2am.\nMiss you all <3',
  images: [sample.image_url, 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1024&q=70'],
  replyTo: 'maya@example.com',
}) });
emails.push({ name: 'photo_update_to_waldo_user', unsubscribe: true, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Miguel', profileUrl: `${SITE}/u/maya`, caption: 'Quick one from the beach.',
  images: [sample.image_url], replyTo: 'maya@example.com', isWaldoUser: true, updatesUrl: 'https://waldodays.com/Updates',
}) });
emails.push({ name: 'photo_update_nudge', unsubscribe: true, ...photoUpdateEmail({
  userName: 'Maya Cohen', recipientName: 'Miguel', caption: '', images: [sample.image_url], kind: 'nudge',
}) });
emails.push({ name: 'weekly_reminder', unsubscribe: true, ...weeklyReminderEmail({
  firstName: 'Maya', recipientCount: 184, lastPost: { recipient_count: 184, seen: 141 }, siteUrl: SITE,
}) });
emails.push({ name: 'weekly_reminder_no_people', unsubscribe: true, ...weeklyReminderEmail({
  firstName: 'Maya', recipientCount: 0, lastPost: null, siteUrl: SITE,
}) });
emails.push({ name: 'follow_request', ...followRequestEmail({ subscriberEmail: 'miguel@example.com', approveUrl: `${SITE}/follow/confirm?approve=example`, translator }) });

const alerts = [
  { level: 14, result: { id: 'il-183', label: 'Israel: 183 days', left: 12 } },
  { level: 'over', result: { id: 'schengen', label: 'Schengen: 90 in 180', left: -3, say: { text: 'Your plans go over 90 days in the 180 ending {date}', vars: { date: '2026-08-04' } } } },
];
emails.push({ name: 'limit_alert', unsubscribe: true, ...limitAlertEmail({
  firstName: 'Miguel', lines: alerts.map((a) => alertLine(a, translator)), over: true, siteUrl: SITE, translator,
}) });

for (const e of emails) {
  const html = renderLayout(e.html, {
    siteUrl: SITE,
    preheader: e.preheader,
    unsubscribeUrl: e.unsubscribe ? sample.unsubscribe_url : undefined,
    reason: translator.t("You're getting this because {name} shares their travels with you on Waldo.", { name: 'Maya Cohen' }),
    translator,
  });
  writeFileSync(`${dir}${e.name}.html`, html);
}
writeFileSync(`${dir}index.html`, `<!doctype html><meta charset="utf-8"><title>Waldo emails</title><ul>${emails
  .map((e) => `<li><a href="${e.name}.html">${e.name}</a>: ${e.subject.replace(/</g, '&lt;')}</li>`)
  .join('')}</ul>`);
console.log(`wrote ${emails.length} previews to ${dir}`);
