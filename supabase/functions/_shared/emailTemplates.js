// The content of every email Waldo sends.
//
// DEFAULT_TEMPLATES are the four templates admins can edit (table
// email_templates, Admin → Email templates). The database copy is used when
// present; these are the fallback and the source for
// supabase/migrations/*_email_templates.sql (regenerate it with
// `node scripts/email-templates-sql.mjs`). Placeholders are filled by
// fillTemplate() in emailLayout.js, which escapes the values.
//
// The other emails are built in code because they contain lists or logic.
//
// Emails people can get today take a translator (emailTranslator.js) and go out
// in the reader's language; t() looks the English up in emailLocales/<code>.js.
// The digests, photo updates and Sunday reminder are switched off and only in English.
import {
  button, checklist, divider, escapeHtml, eyebrow, heading, panel, para, personRow, personTable,
  photo, placeCard, placeImage, small, subheading,
} from './emailLayout.js';
import { createTranslator, ENGLISH } from './translate.js';

const english = createTranslator(ENGLISH);

const SIGN_UP_URL = 'https://waldodays.com/login?mode=signup';

// The "what is Waldo" pitch at the bottom of emails people receive from a Waldo
// user, for recipients who don't use it yet. Same promise as the homepage:
// share the city you're in, never your exact location; day counting is a bonus.
const PITCH_HEADING = 'Let people know where you are';
const PITCH_TEXT = "Waldo shares the city you're in, never your exact location: in your email signature, on a profile link, and in a short email like this one when you land somewhere new. It updates itself from your Google Calendar, and counts your days in each country too. Free to start.";
const PHOTO_PITCH_HEADING = PITCH_HEADING;
const PHOTO_PITCH_TEXT = PITCH_TEXT;

// The end of the invite email: a plain way to say "no thanks". Kept as its own
// block so the migration that adds it to the stored template uses the same HTML.
const inviteOptOut = (t) => small(t("Rather not get these? <a href=\"{{unsubscribe_url}}\" style=\"color:inherit;\">Opt out</a> and {{inviter_first_name}} won't be able to add you again."));
export const INVITE_OPT_OUT = inviteOptOut(english.t);

/** The editable templates, by name. */
export const emailTemplates = ({ t }) => ({
  location_update_email: {
    subject: t('{{user_name}} is now in {{city}} ✈️'),
    description: 'Sent to connections when someone arrives in a new city.',
    variables: ['recipient_name', 'user_name', 'city', 'country', 'date_range', 'duration', 'url', 'image_url'],
    body: [
      eyebrow(t('Location update')),
      heading(t('{{user_name}} is in {{city}}')),
      para(t('Hi {{recipient_name}}, {{user_name}} just shared a new stop on Waldo.')),
      placeCard({
        label: t('Now in'),
        city: '{{city}}',
        country: '{{country}}',
        meta: '{{date_range}}{{#duration}} &nbsp;·&nbsp; {{duration}}{{/duration}}',
        imageHtml: `{{#image_url}}${placeImage('{{image_url}}')}{{/image_url}}`,
      }),
      para(t('Nearby, or know someone who is? Reply to this email and it goes straight to {{user_name}}.')),
      button('{{url}}', t("See {{user_name}}'s profile")),
      divider(),
      subheading(t(PITCH_HEADING)),
      para(t(PITCH_TEXT), { muted: true, size: 14 }),
      button(SIGN_UP_URL, t('Try Waldo'), { variant: 'dark' }),
    ].join('\n'),
  },

  location_expiry_reminder: {
    subject: t('Your stay in {{city}} ends today. Where next?'),
    description: "Sent on the last day of a stay when there's no next location yet.",
    variables: ['first_name', 'user_name', 'city', 'url'],
    body: [
      eyebrow(t('Reminder')),
      heading(t('Where to next, {{first_name}}?')),
      para(t('Your stay in <strong>{{city}}</strong> ends today. Add your next stop so your signature, your profile and your people show the right city.')),
      button('{{url}}', t('Add my next location')),
      small(t('Staying a little longer? Open the trip and change its end date.')),
    ].join('\n'),
  },

  location_followup_reminder: {
    subject: t('Still in {{city}}?'),
    description: "Sent 3 days after a stay ends when there's still no newer location.",
    variables: ['first_name', 'user_name', 'city', 'end_date', 'url', 'calendar_tip'],
    body: [
      eyebrow(t('Reminder')),
      heading(t('Where are you now, {{first_name}}?')),
      para(t('Your stay in <strong>{{city}}</strong> ended on {{end_date}}, and Waldo hasn’t heard where you went next. Add where you are so your signature, your profile and your people show the right city.')),
      button('{{url}}', t('Add where I am')),
      small(t('Still in {{city}}? Open the trip and change its end date.')),
      '{{#calendar_tip}}' + small(t('Connect Google Calendar and Waldo picks up your trips by itself, so your city stays current.')) + '{{/calendar_tip}}',
    ].join('\n'),
  },

  invite_email: {
    subject: t('{{inviter_first_name}} is sharing their city with you'),
    description: 'Sent when someone adds a person in People. Short, like a location-sharing invite, city-level only: they added you, you will hear when they arrive in a new city, and one line on what Waldo is (sharing your city; day counting as a bonus).',
    variables: ['inviter_name', 'inviter_first_name', 'recipient_name', 'email', 'app_url', 'signup_url', 'unsubscribe_url'],
    body: [
      eyebrow(t('Location sharing')),
      heading(t('{{inviter_first_name}} is sharing their city with you')),
      para(t('Hi {{recipient_name}}, <strong>{{inviter_name}}</strong> added you on Waldo, so you’ll always know which city they’re in. When they land somewhere new, you’ll get a short email saying where. Just the city, never their exact location.')),
      para(t('Waldo lets you share the city you’re in with friends, family and coworkers, in your email signature, on a profile link and in emails like this one. It counts your days in each country too. It’s free to start.'), { muted: true, size: 14 }),
      button('{{signup_url}}', t('Share my city too'), { variant: 'dark' }),
      inviteOptOut(t),
    ].join('\n'),
  },

  home_base_request: {
    subject: "{{requester_name}} asked where you're based 🌍",
    description: 'Sent to a friend asking which city they live in.',
    variables: ['requester_name', 'friend_first_name', 'submit_url'],
    body: [
      eyebrow('A question from {{requester_name}}'),
      heading('Hi {{friend_first_name}}, where are you based?'),
      para("<strong>{{requester_name}}</strong> is making a map of where their friends and family live, so they know who to look up when they travel. They'd love to add you."),
      para("Tap the button, confirm the city we suggest, and you're done. It takes about ten seconds."),
      button('{{submit_url}}', 'Share my home city'),
      panel(checklist([
        '<strong>Your city only</strong>, nothing more precise',
        '<strong>No GPS tracking</strong>: you confirm the city yourself',
        '<strong>No account</strong> and nothing to install',
      ])),
      small("Rather not share? Just ignore this email and nothing happens."),
    ].join('\n'),
  },
  // "Where are you?": a one-time question, not tracking. Replaces
  // home_base_request, which asked where someone lives.
  where_are_you_request: {
    subject: 'Where are you? {{requester_name}} is asking',
    description: 'Sent when someone asks a friend "Where are you?": a one-time answer, not tracking. Leads with what the friend gets from answering.',
    variables: ['requester_name', 'friend_first_name', 'submit_url'],
    body: [
      eyebrow('A question from {{requester_name}}'),
      heading('Hi {{friend_first_name}}, where are you?'),
      para("<strong>{{requester_name}}</strong> would love to know where in the world you are right now. Telling them helps you too:"),
      panel(checklist([
        '<strong>Introductions.</strong> If {{requester_name}} knows people where you are, they can put you in touch',
        '<strong>Local tips.</strong> In a city they know, they can tell you where to eat, stay and go',
        '<strong>A catch-up.</strong> Next time one of you is passing through, you&rsquo;ll know to say hi',
      ])),
      para("Pick your city, say how long you're there (a day, a week, or you live there) and you're done. It takes about ten seconds."),
      button('{{submit_url}}', 'Tell them where I am'),
      small("One answer, one time: your city only, no tracking and no account. A short stay drops off their map by itself when it ends. Rather not say? Just ignore this email and nothing happens."),
    ].join('\n'),
  },
});

export const DEFAULT_TEMPLATES = emailTemplates(english);

// ---------------------------------------------------------------------------
// Emails built in code. All arguments are raw text; escaping happens here.
// ---------------------------------------------------------------------------

const firstWord = (s) => String(s || '').trim().split(/\s+/)[0] || '';

/**
 * First name to greet someone by, or '' when we don't really know it.
 * Contacts saved without a name get their email handle as a name
 * ("levy.agaronnik", "asterman"), and "Hi asterman" reads like spam, so a
 * name that looks like a handle, or is the email's handle, is dropped.
 */
export function greetingName(name, email = '') {
  const first = firstWord(name);
  if (!first || /[@._\d]/.test(first)) return '';
  const handle = String(email || '').split('@')[0].toLowerCase();
  if (handle && first === first.toLowerCase() && handle.replace(/[^a-z]/g, '').startsWith(first)) return '';
  return first;
}

/** "Mar 4 – Mar 9", "From Mar 4", or "" for missing dates. */
export function formatDateRange(start, end, { t, formatDate } = english) {
  const fmt = (d) => formatDate(d, 'day', 'UTC');
  if (!start) return '';
  if (!end) return t('From {date}', { date: fmt(start) });
  return `${fmt(start)} – ${fmt(end)}`;
}

/** "3 nights", "1 night", "1 day", or "" when the stay has no end date. */
export function formatDuration(start, end, { tn } = english) {
  if (!start || !end) return '';
  const nights = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  if (nights <= 0) return tn(1, '{n} day', '{n} days');
  return tn(nights, '{n} night', '{n} nights');
}

/**
 * Daily or weekly digest of connections' trips.
 * @param {{period: 'daily'|'weekly', recipientName?: string, items: {name: string, city: string, country?: string, start_date?: string, end_date?: string}[], siteUrl: string}} args
 */
export function digestEmail({ period, recipientName, items, siteUrl }) {
  const weekly = period === 'weekly';
  const count = items.length;
  const rows = items.map((it) =>
    personRow({
      initial: escapeHtml((it.name || '?').charAt(0).toUpperCase()),
      title: `<strong>${escapeHtml(it.name)}</strong> is in <strong>${escapeHtml(it.city)}</strong>${it.country ? `, ${escapeHtml(it.country)}` : ''}`,
      detail: escapeHtml(formatDateRange(it.start_date, it.end_date)),
    })
  );
  const first = firstWord(recipientName);
  return {
    subject: weekly
      ? `Your week on Waldo: ${count} ${count === 1 ? 'update' : 'updates'}`
      : `Today on Waldo: ${count} ${count === 1 ? 'update' : 'updates'}`,
    preheader: items.slice(0, 3).map((it) => `${it.name} in ${it.city}`).join(' · '),
    html: [
      eyebrow(weekly ? 'Your weekly digest' : 'Your daily digest'),
      heading(weekly ? 'Where everyone was this week' : "Where everyone's been today"),
      para(`${first ? `Hi ${escapeHtml(first)}, h` : 'H'}ere ${count === 1 ? 'is the latest move' : `are the latest ${count} moves`} from the people you follow.`),
      personTable(rows),
      button(`${siteUrl}/map`, 'Open the map'),
      small(`You get this ${weekly ? 'weekly' : 'daily'} summary instead of separate emails. Change it any time in <a href="${siteUrl}/Profile" style="color:inherit;">your profile</a>.`),
    ].join('\n'),
  };
}

/** Sent to both people when two connections are in the same city. */
export function proximityEmail({ recipientName, otherName, city, country, siteUrl, translator = english }) {
  const { t } = translator;
  const other = otherName || t('a friend');
  const name = escapeHtml(firstWord(recipientName));
  const both = { other: `<strong>${escapeHtml(other)}</strong>` };
  return {
    subject: t('You and {other} are both in {city}! 🌍', { other, city }),
    preheader: t('Small world. Time for a coffee?'),
    html: [
      eyebrow(t('Small world')),
      heading(t("You're both in {city}", { city: escapeHtml(city) })),
      para(name
        ? t('Hi {name}, you and {other} are in the same city right now.', { name, ...both })
        : t('You and {other} are in the same city right now.', both)),
      placeCard({ label: t('Right now'), city: escapeHtml(city), country: escapeHtml(country || '') }),
      para(t('Why not reach out and grab a coffee? ☕')),
      button(`${siteUrl}/map`, t('See who else is nearby')),
    ].join('\n'),
  };
}

/** Double opt-in: sent when someone asks to follow a public profile. */
export function confirmFollowEmail({ ownerName, confirmUrl, translator = english }) {
  const { t } = translator;
  const owner = escapeHtml(ownerName);
  return {
    subject: t('Confirm: follow {name} on Waldo', { name: ownerName }),
    preheader: t("One click and you'll get an email when {name} arrives somewhere new.", { name: firstWord(ownerName) }),
    html: [
      eyebrow(t('Please confirm')),
      heading(t("Follow {name}'s travels?", { name: owner })),
      para(t("Someone (hopefully you) asked for an email from Waldo whenever {name} arrives somewhere new. Confirm below and we'll ask {name} to approve you.", { name: owner })),
      button(escapeHtml(confirmUrl), t('Yes, follow {name}', { name: owner })),
      panel(checklist([
        t('City-level updates only, never GPS'),
        t('No account or app needed'),
        t('Unsubscribe with one click from any email'),
      ])),
      small(t("Didn't ask for this? Ignore this email and you won't hear from us. The link expires in 7 days.")),
    ].join('\n'),
  };
}

/** Sent to a Waldo user when someone asks to follow their public profile. Nothing is shared until they approve. */
export function followRequestEmail({ subscriberEmail, approveUrl, translator = english }) {
  const { t } = translator;
  return {
    subject: t('{email} wants to follow your travels', { email: subscriberEmail }),
    preheader: t('Approve or decline. Nothing is shared until you approve.'),
    html: [
      eyebrow(t('Follow request')),
      heading(t('Someone wants to follow your travels')),
      para(t('{email} asked on your public profile for an email when you arrive somewhere new, and confirmed their address. Nothing is shared with them unless you approve.', { email: `<strong>${escapeHtml(subscriberEmail)}</strong>` })),
      button(escapeHtml(approveUrl), t('Approve or decline')),
      small(t("Don't know them? Decline, or just ignore this email: the request expires in 30 days. Only trips you've shared are ever sent, city only.")),
    ].join('\n'),
  };
}

/** First line of a caption, shortened for a subject or preview. */
export function captionSnippet(caption, max = 70) {
  const line = String(caption || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

const photoCount = (n) => `${n} photo${n === 1 ? '' : 's'}`;

/**
 * A photo update (photos and a caption), sent from the poster's name
 * with replies going to them. `images` are URLs checked by sendPhotoUpdate.
 * `replyTo` (the poster's email, already the Reply-To) adds a "Reply" button;
 * `isWaldoUser` drops the "try Waldo" pitch for people who already use it.
 * @param {{userName: string, recipientName?: string, caption?: string, images?: string[], profileUrl?: string,
 *          kind?: 'update' | 'nudge', replyTo?: string, isWaldoUser?: boolean}} args
 */
export function photoUpdateEmail({ userName, recipientName, caption, images = [], profileUrl, kind = 'update', replyTo, isWaldoUser = false, updatesUrl }) {
  const firstName = escapeHtml(String(userName || '').trim().split(/\s+/)[0] || userName);
  const snippet = captionSnippet(caption);
  // The inbox already shows the poster's name as the sender, so the subject
  // is just their caption; only without one does it need the name.
  const subject = snippet || `${userName} shared ${photoCount(images.length)}`;
  const body = String(caption || '').trim();
  const replyUrl = replyTo
    ? `mailto:${encodeURIComponent(replyTo).replace(/%40/g, '@')}?subject=${encodeURIComponent(`Re: ${subject}`)}`
    : '';
  return {
    subject: kind === 'nudge' ? `In case you missed it: ${subject}` : subject,
    preheader: images.length ? photoCount(images.length) : '',
    html: [
      kind === 'nudge' ? eyebrow('In case you missed it') : '',
      heading(images.length ? `${firstName} shared ${photoCount(images.length)}` : `An update from ${firstName}`),
      recipientName ? para(`Hi ${escapeHtml(recipientName)},`) : '',
      body ? para(escapeHtml(body).replace(/\r?\n/g, '<br />')) : '',
      images.map((src, i) => photo(escapeHtml(src), escapeHtml(`Photo ${i + 1} of ${images.length} from ${userName}`))).join('\n'),
      replyUrl ? button(escapeHtml(replyUrl), `Reply to ${firstName}`, { variant: 'dark' }) : '',
      para(
        `Hit reply and it goes straight to ${firstName}.${profileUrl ? ` <a href="${escapeHtml(profileUrl)}" style="color:inherit;">See ${firstName}&rsquo;s profile</a>.` : ''}`,
        { muted: true, size: 14, align: 'center' },
      ),
      isWaldoUser && updatesUrl
        ? para(`It&rsquo;s also in your <a href="${escapeHtml(updatesUrl)}" style="color:inherit;">Updates on Waldo</a>, with everything else your people have shared.`, { muted: true, size: 14, align: 'center' })
        : '',
      ...(isWaldoUser ? [] : [
        divider(),
        subheading(PHOTO_PITCH_HEADING),
        para(PHOTO_PITCH_TEXT, { muted: true, size: 14 }),
        button(SIGN_UP_URL, 'Try Waldo'),
      ]),
    ].filter(Boolean).join('\n'),
  };
}

/**
 * The Sunday-evening "share your week" reminder, sent to a Waldo user who
 * hasn't posted that week (functions/sendWeeklyReminders).
 * @param {{firstName?: string, recipientCount: number, lastPost?: {recipient_count?: number, seen?: number} | null, siteUrl: string}} args
 *   recipientCount: people who'd get an update now (0 = nobody added yet).
 */
export function weeklyReminderEmail({ firstName, recipientCount, lastPost, siteUrl }) {
  const site = String(siteUrl || 'https://waldodays.com').replace(/\/$/, '');
  const hi = firstName ? `, ${escapeHtml(firstName)}` : '';
  const people = `${recipientCount} ${recipientCount === 1 ? 'person' : 'people'}`;
  if (recipientCount === 0) {
    return {
      subject: 'How was your week?',
      preheader: 'Add your people, then share a few photos from your week.',
      html: [
        eyebrow('Your week'),
        heading(`How was your week${hi}?`),
        para('Add the people you&rsquo;d like to keep up with: friends, family, the old colleagues you keep meaning to write to. Then share a few photos from your week, and every one of them gets it in their inbox.'),
        button(`${site}/Connections`, 'Add your people'),
        small('Waldo sends this on Sunday evenings when you haven&rsquo;t shared that week. You can turn it off in your settings or with the link below.'),
      ].join('\n'),
    };
  }
  const last = lastPost?.recipient_count
    ? `Your last update went to ${lastPost.recipient_count} ${lastPost.recipient_count === 1 ? 'person' : 'people'}${lastPost.seen ? `, and ${lastPost.seen} have seen it` : ''}.`
    : '';
  return {
    subject: 'How was your week?',
    preheader: `A few photos and a line or two. Your ${people} will get it.`,
    html: [
      eyebrow('Your week'),
      heading(`How was your week${hi}?`),
      para(`A few photos and a line or two is all it takes. Your ${people} get it straight in their inbox, with no algorithm in between.`),
      last ? para(last, { muted: true, size: 14 }) : '',
      button(`${site}/Updates?compose=1`, 'Share your week'),
      small('Waldo sends this on Sunday evenings when you haven&rsquo;t shared that week. You can turn it off in your settings or with the link below.'),
    ].filter(Boolean).join('\n'),
  };
}

/**
 * Day-limit alert (Waldo Plus, functions/sendLimitAlerts): you're 30, 14 or 7
 * days from a tax or visa day limit, or your trips go over it.
 * @param {{firstName?: string, lines: string[], over: boolean, siteUrl: string}} args
 *   lines: one per rule, from alertLine() in src/lib/limitAlerts.js, already in the reader's language.
 */
export function limitAlertEmail({ firstName, lines, over, siteUrl, translator = english }) {
  const { t, tn } = translator;
  const site = String(siteUrl || 'https://waldodays.com').replace(/\/$/, '');
  const name = escapeHtml(firstName);
  const title = () => {
    if (over) return name ? t('{name}, your trips go over a limit', { name }) : t('Your trips go over a limit');
    return name ? t("{name}, you're getting close to a limit", { name }) : t("You're getting close to a limit");
  };
  return {
    subject: lines.length === 1 ? lines[0] : tn(lines.length, '{n} of your day limits is getting close', '{n} of your day limits are getting close'),
    preheader: over ? t('Your trips go over a day limit you follow.') : t('Counting the trips you have planned.'),
    html: [
      eyebrow(t('Day limits')),
      heading(title()),
      panel(lines.map((l) => `<strong>${escapeHtml(l)}</strong>`).join('<br>')),
      para(t('These counts include the trips you have planned. Change a trip and the numbers change with it.'), { muted: true, size: 14 }),
      button(`${site}/Dashboard`, t('See your days')),
      small(t('Estimates to help you plan, not tax or legal advice. You get these because you follow these rules on Waldo Plus; turn them off on your Dashboard or with the link below.')),
    ].join('\n'),
  };
}
