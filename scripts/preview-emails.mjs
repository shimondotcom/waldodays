// Renders every Waldo email with sample data into .email-previews/ (one HTML
// file per email plus index.html) so the design can be checked in a browser.
//   node scripts/preview-emails.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fillTemplate, renderLayout } from '../supabase/functions/_shared/emailLayout.js';
import {
  DEFAULT_TEMPLATES, digestEmail, formatDateRange, formatDuration, confirmFollowEmail, newFollowerEmail, proximityEmail,
} from '../supabase/functions/_shared/emailTemplates.js';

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
  emails.push({ name, subject: fillTemplate(t.subject, sample, { escape: false }), html: fillTemplate(t.body, sample), unsubscribe: name !== 'location_expiry_reminder' && name !== 'home_base_request' });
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
emails.push({ name: 'new_follower', ...newFollowerEmail({ subscriberEmail: 'sam@example.com', siteUrl: SITE }) });

for (const e of emails) {
  const html = renderLayout(e.html, {
    siteUrl: SITE,
    preheader: e.preheader,
    unsubscribeUrl: e.unsubscribe ? sample.unsubscribe_url : undefined,
    reason: "You're getting this because Maya Cohen shares their travels with you on Waldo.",
  });
  writeFileSync(`${dir}${e.name}.html`, html);
}
writeFileSync(`${dir}index.html`, `<!doctype html><meta charset="utf-8"><title>Waldo emails</title><ul>${emails
  .map((e) => `<li><a href="${e.name}.html">${e.name}</a>: ${e.subject.replace(/</g, '&lt;')}</li>`)
  .join('')}</ul>`);
console.log(`wrote ${emails.length} previews to ${dir}`);
