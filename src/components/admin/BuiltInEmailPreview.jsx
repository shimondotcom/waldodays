import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { renderLayout } from '../../../supabase/functions/_shared/emailLayout.js';
import {
  digestEmail, photoUpdateEmail, proximityEmail, weeklyReminderEmail,
} from '../../../supabase/functions/_shared/emailTemplates.js';

// Emails built in code (supabase/functions/_shared/emailTemplates.js) rather
// than stored in email_templates. Shown here with sample data, rendered by the
// same functions the edge functions send with, so they can be checked but not
// edited from the admin panel.

const SITE = 'https://waldodays.com';
// Placeholder images in public/email-samples (real posts link to uploaded photos).
const SAMPLE_PHOTOS = ['sea', 'city', 'hills'].map((n) => `${window.location.origin}/email-samples/${n}.svg`);
const SAMPLE_CAPTION = 'A long weekend in Lisbon. Pastéis de nata every morning, sunset at Miradouro da Graça, and far too many hills.\nBack in Tel Aviv on Tuesday!';

const post = (extra) => photoUpdateEmail({
  userName: 'Maya Cohen',
  recipientName: 'Miguel',
  caption: SAMPLE_CAPTION,
  images: SAMPLE_PHOTOS,
  profileUrl: `${SITE}/u/maya`,
  replyTo: 'maya@example.com',
  updatesUrl: `${SITE}/Updates`,
  ...extra,
});

const postReason = "You're getting this because Maya Cohen shares updates with you on Waldo.";
const accountReason = "You're getting this because you have a Waldo account.";

export const BUILT_IN_EMAILS = [
  {
    id: 'photo_update',
    label: 'Photo Post',
    description: 'A post with photos and a caption, sent from the poster to their people. This is what someone who doesn\'t use Waldo yet sees.',
    from: 'Maya Cohen',
    build: () => ({ ...post(), reason: postReason, unsubscribe: true }),
  },
  {
    id: 'photo_update_waldo_user',
    label: 'Photo Post (to a Waldo user)',
    description: 'The same post to someone who already uses Waldo: no "try Waldo" pitch at the bottom.',
    from: 'Maya Cohen',
    build: () => ({ ...post({ isWaldoUser: true }), reason: postReason, unsubscribe: true }),
  },
  {
    id: 'photo_update_text',
    label: 'Text-only Post',
    description: 'A post with no photos, just the caption.',
    from: 'Maya Cohen',
    build: () => ({ ...post({ images: [] }), reason: postReason, unsubscribe: true }),
  },
  {
    id: 'photo_update_nudge',
    label: 'Post Reminder ("In case you missed it")',
    description: 'A post sent again to people who hadn\'t opened it.',
    from: 'Maya Cohen',
    build: () => ({ ...post({ kind: 'nudge' }), reason: postReason, unsubscribe: true }),
  },
  {
    id: 'weekly_reminder',
    label: 'Weekly "How was your week?"',
    description: 'Sunday evening, to Waldo users who haven\'t posted that week.',
    from: 'Waldo',
    build: () => ({
      ...weeklyReminderEmail({ firstName: 'Maya', recipientCount: 32, lastPost: { recipient_count: 32, seen: 12 }, siteUrl: SITE }),
      reason: accountReason,
      unsubscribe: true,
    }),
  },
  {
    id: 'digest',
    label: 'Weekly Digest',
    description: 'For people who chose a digest instead of separate trip emails.',
    from: 'Waldo',
    build: () => ({
      ...digestEmail({
        period: 'weekly',
        recipientName: 'Miguel Lee',
        siteUrl: SITE,
        items: [
          { name: 'Maya Cohen', city: 'Lisbon', country: 'Portugal', start_date: '2026-06-01', end_date: '2026-06-07' },
          { name: 'Dan Levi', city: 'Berlin', country: 'Germany', start_date: '2026-06-03', end_date: '2026-06-05' },
        ],
      }),
      reason: accountReason,
    }),
  },
  {
    id: 'proximity',
    label: 'Both in the Same City',
    description: 'Sent to two connections who are in the same city.',
    from: 'Waldo',
    build: () => ({
      ...proximityEmail({ recipientName: 'Miguel Lee', otherName: 'Maya Cohen', city: 'Lisbon', country: 'Portugal', siteUrl: SITE }),
      reason: accountReason,
    }),
  },
];

export default function BuiltInEmailPreview({ email }) {
  if (!email) return null;
  const message = email.build();
  const html = renderLayout(message.html, {
    siteUrl: window.location.origin,
    logoUrl: '/waldo-logo.png',
    preheader: message.preheader,
    reason: message.reason,
    unsubscribeUrl: message.unsubscribe ? '#' : undefined,
  });

  return (
    <div className="flex flex-col h-full gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-2xl font-bold text-gray-900">{email.label}</h2>
          <Badge variant="secondary">Built in, read-only</Badge>
        </div>
        <p className="text-sm text-gray-500">{email.description}</p>
        <p className="text-xs text-gray-400 mt-1">
          Wording lives in supabase/functions/_shared/emailTemplates.js. Shown with sample data.
        </p>
      </div>
      <Card>
        <CardHeader className="pb-4 border-b">
          <CardDescription>From: {email.from} &nbsp;·&nbsp; To: sam@example.com</CardDescription>
          <CardTitle className="text-lg font-medium">Subject: {message.subject}</CardTitle>
          {message.preheader && <CardDescription className="truncate">Preview: {message.preheader}</CardDescription>}
        </CardHeader>
        <CardContent className="p-0 bg-gray-100">
          <iframe
            srcDoc={html}
            style={{ width: '100%', minHeight: '900px', border: 'none', borderRadius: '0 0 8px 8px' }}
            title={`${email.label} preview`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
