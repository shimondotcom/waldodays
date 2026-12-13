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
import {
  button, checklist, divider, escapeHtml, eyebrow, heading, panel, para, personRow, personTable,
  photo, placeCard, placeImage, small, subheading,
} from './emailLayout.js';

const SIGN_UP_URL = 'https://waldo.community/login?mode=signup';

/**
 * Removes the "try Waldo" pitch (divider, heading, text and sign-up button) from
 * a rendered email, for emails sent from a member's own domain. Works on stored,
 * admin-edited templates too: it cuts from the last divider before the sign-up
 * link to the end of that button.
 */
export function stripWaldoPitch(html) {
  const out = String(html);
  const signUp = out.search(/href="https:\/\/(www\.)?waldo\.community\/login\?mode=signup/);
  if (signUp < 0) return out;
  const divider = out.lastIndexOf('<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:12px 0 28px;">', signUp);
  const endMarker = '<div style="clear:both;"></div>';
  const end = out.indexOf(endMarker, signUp);
  if (divider < 0 || end < 0) return out;
  return out.slice(0, divider) + out.slice(end + endMarker.length);
}

// The "what is Waldo" pitch at the bottom of photo updates, for recipients who
// don't use Waldo yet.
const PHOTO_PITCH_HEADING = 'Share your own week';
const PHOTO_PITCH_TEXT = "Waldo sends a few photos and a line or two from you to everyone you know, straight to their inbox, and keeps the updates people share with you in one place. No algorithm deciding who sees it, and nobody needs an app.";

// The "what is Waldo" pitch at the bottom of trip emails people receive from a Waldo user.
const PITCH_HEADING = 'Let your people know where you are';
const PITCH_TEXT = "Connect your Google Calendar and Waldo finds your trips. On the day you land, the people you choose get a short email from you, so friends who live there know you're in town. No posting, no algorithm, and your friends don't need an account.";

// The end of the invite email: a plain way to say "no thanks". Kept as its own
// block so the migration that adds it to the stored template uses the same HTML.
export const INVITE_OPT_OUT = [
  divider(),
  subheading('Not for you?'),
  para("That's completely fine. If you'd rather not get updates from {{inviter_name}}, click below and you're off their list. They won't be able to add you again.", { muted: true, size: 14 }),
  button('{{unsubscribe_url}}', 'No thanks, opt me out', { variant: 'outline' }),
].join('\n');

export const DEFAULT_TEMPLATES = {
  location_update_email: {
    subject: '{{user_name}} is now in {{city}} ✈️',
    description: 'Sent to connections when someone arrives in a new city.',
    variables: ['recipient_name', 'user_name', 'city', 'country', 'date_range', 'duration', 'url', 'image_url'],
    body: [
      eyebrow('Location update'),
      heading('{{user_name}} is in {{city}}'),
      para('Hi {{recipient_name}}, {{user_name}} just shared a new stop on Waldo.'),
      placeCard({
        city: '{{city}}',
        country: '{{country}}',
        meta: '{{date_range}}{{#duration}} &nbsp;·&nbsp; {{duration}}{{/duration}}',
        imageHtml: `{{#image_url}}${placeImage('{{image_url}}')}{{/image_url}}`,
      }),
      para('Nearby, or know someone who is? Reply to this email and it goes straight to {{user_name}}.'),
      button('{{url}}', "See {{user_name}}'s profile"),
      divider(),
      subheading(PITCH_HEADING),
      para(PITCH_TEXT, { muted: true, size: 14 }),
      button(SIGN_UP_URL, 'Try Waldo', { variant: 'dark' }),
    ].join('\n'),
  },

  location_expiry_reminder: {
    subject: 'Your stay in {{city}} ends today. Where next?',
    description: "Sent on the last day of a stay when there's no next location yet.",
    variables: ['first_name', 'user_name', 'city', 'url'],
    body: [
      eyebrow('Reminder'),
      heading('Where to next, {{first_name}}?'),
      para('Your stay in <strong>{{city}}</strong> ends today. Add your next stop so the people following along know where to find you.'),
      button('{{url}}', 'Add my next location'),
      small('Staying a little longer? Open the trip and change its end date.'),
    ].join('\n'),
  },

  location_followup_reminder: {
    subject: 'Still in {{city}}?',
    description: "Sent 3 days after a stay ends when there's still no newer location.",
    variables: ['first_name', 'user_name', 'city', 'end_date', 'url', 'calendar_tip'],
    body: [
      eyebrow('Reminder'),
      heading('Where are you now, {{first_name}}?'),
      para('Your stay in <strong>{{city}}</strong> ended on {{end_date}}, and Waldo hasn\'t heard where you went next. Add your current stop so the people following along know where to find you.'),
      button('{{url}}', 'Add where I am'),
      small('Still in {{city}}? Open the trip and change its end date.'),
      '{{#calendar_tip}}' + small('Connect Google Calendar and Waldo picks up your trips by itself, so you won\'t need to remember.') + '{{/calendar_tip}}',
    ].join('\n'),
  },

  invite_email: {
    subject: '{{inviter_name}} added you on Waldo',
    description: "Sent when someone adds a connection by email: explains Waldo and what they'll receive.",
    variables: ['inviter_name', 'recipient_name', 'email', 'app_url', 'unsubscribe_url'],
    body: [
      eyebrow("You've been added"),
      heading('{{inviter_name}} wants to keep you in the loop'),
      para('Hi {{recipient_name}}, <strong>{{inviter_name}}</strong> added you on Waldo, so you can keep up with them without another app or feed.'),
      para("Every so often you'll get an email from {{inviter_name}} with a few photos from their week. When they travel, you'll also get a short note on the day they land. Reply to any of them and it goes straight to {{inviter_name}}."),
      panel(checklist([
        'No app to download and no account needed',
        'Straight to your inbox, with no algorithm in between',
        'Unsubscribe with one click, any time',
      ])),
      button('{{app_url}}', 'What is Waldo?', { variant: 'dark' }),
      INVITE_OPT_OUT,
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
};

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
export function formatDateRange(start, end) {
  const fmt = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  if (!start) return '';
  if (!end) return `From ${fmt(start)}`;
  return `${fmt(start)} – ${fmt(end)}`;
}

/** "3 nights", "1 night", "1 day", or "" when the stay has no end date. */
export function formatDuration(start, end) {
  if (!start || !end) return '';
  const nights = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  if (nights <= 0) return '1 day';
  return nights === 1 ? '1 night' : `${nights} nights`;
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
export function proximityEmail({ recipientName, otherName, city, country, siteUrl }) {
  const other = escapeHtml(otherName || 'a friend');
  return {
    subject: `You and ${otherName || 'a friend'} are both in ${city}! 🌍`,
    preheader: `Small world. Time for a coffee?`,
    html: [
      eyebrow('Small world'),
      heading(`You're both in ${escapeHtml(city)}`),
      para(`Hi ${escapeHtml(firstWord(recipientName) || 'there')}, you and <strong>${other}</strong> are in the same city right now.`),
      placeCard({ label: 'Right now', city: escapeHtml(city), country: escapeHtml(country || '') }),
      para('Why not reach out and grab a coffee? ☕'),
      button(`${siteUrl}/map`, 'See who else is nearby'),
    ].join('\n'),
  };
}

/** Double opt-in: sent when someone asks to follow a public profile. */
export function confirmFollowEmail({ ownerName, confirmUrl }) {
  const owner = escapeHtml(ownerName);
  return {
    subject: `Confirm: follow ${ownerName} on Waldo`,
    preheader: `One click and you'll get an email when ${firstWord(ownerName)} arrives somewhere new.`,
    html: [
      eyebrow('Please confirm'),
      heading(`Follow ${owner}'s travels?`),
      para(`Someone (hopefully you) asked for an email from Waldo whenever ${owner} arrives somewhere new. Confirm below and you're set.`),
      button(escapeHtml(confirmUrl), `Yes, follow ${owner}`),
      panel(checklist([
        'City-level updates only, never GPS',
        'No account or app needed',
        'Unsubscribe with one click from any email',
      ])),
      small("Didn't ask for this? Ignore this email and you won't hear from us. The link expires in 7 days."),
    ].join('\n'),
  };
}

/** Sent to a Waldo user when someone subscribes on their public profile. */
export function newFollowerEmail({ subscriberEmail, siteUrl }) {
  const who = escapeHtml(subscriberEmail);
  return {
    subject: `${subscriberEmail} is following your travels`,
    preheader: 'Someone subscribed on your public profile.',
    html: [
      eyebrow('New follower'),
      heading('Someone is following your travels'),
      para(`<strong>${who}</strong> confirmed they want updates from your public profile, and will get an email when you arrive somewhere new.`),
      button(`${siteUrl}/Connections`, 'Manage connections'),
      small("Don't know them? Remove them from your connections and they'll stop getting updates."),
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
 * `isWaldoUser` drops the "try Waldo" pitch for people who already use it;
 * `branded` (sent from the poster's own domain) drops every mention of Waldo:
 * the only one left is the small "Powered by Waldo" badge in the footer.
 * @param {{userName: string, recipientName?: string, caption?: string, images?: string[], profileUrl?: string,
 *          kind?: 'update' | 'nudge', replyTo?: string, isWaldoUser?: boolean}} args
 */
export function photoUpdateEmail({ userName, recipientName, caption, images = [], profileUrl, kind = 'update', replyTo, isWaldoUser = false, updatesUrl, branded = false }) {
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
    // One mention of the name in the body, at most: a branded email's header
    // already is the poster's name, so its heading doesn't repeat it.
    html: [
      kind === 'nudge' ? eyebrow('In case you missed it') : '',
      branded
        ? heading(images.length ? photoCount(images.length) : 'A new update')
        : heading(images.length ? `${firstName} shared ${photoCount(images.length)}` : `An update from ${firstName}`),
      recipientName ? para(`Hi ${escapeHtml(recipientName)},`) : '',
      body ? para(escapeHtml(body).replace(/\r?\n/g, '<br />')) : '',
      images.map((src, i) => photo(escapeHtml(src), escapeHtml(`Photo ${i + 1} of ${images.length} from ${userName}`))).join('\n'),
      replyUrl ? button(escapeHtml(replyUrl), `Reply to ${firstName}`, { variant: 'dark' }) : '',
      para(
        `Hit reply and it goes straight to ${firstName}.${profileUrl ? ` <a href="${escapeHtml(profileUrl)}" style="color:inherit;">See ${firstName}&rsquo;s profile</a>.` : ''}`,
        { muted: true, size: 14, align: 'center' },
      ),
      isWaldoUser && updatesUrl && !branded
        ? para(`It&rsquo;s also in your <a href="${escapeHtml(updatesUrl)}" style="color:inherit;">Updates on Waldo</a>, with everything else your people have shared.`, { muted: true, size: 14, align: 'center' })
        : '',
      ...(isWaldoUser || branded ? [] : [
        divider(),
        subheading(PHOTO_PITCH_HEADING),
        para(PHOTO_PITCH_TEXT, { muted: true, size: 14 }),
        button(SIGN_UP_URL, 'Share your week, free'),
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
  const site = String(siteUrl || 'https://waldo.community').replace(/\/$/, '');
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

// ---------------------------------------------------------------------------
// Proximity (weekly city guide newsletter)
// ---------------------------------------------------------------------------

const SANS_STACK = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

/** Double opt-in for a Proximity city newsletter. */
export function proximityConfirmEmail({ cityName, confirmUrl }) {
  const city = escapeHtml(cityName);
  return {
    subject: `Confirm: Proximity ${cityName}, every Thursday`,
    preheader: `One click and the best things to do in ${cityName} land in your inbox every week.`,
    html: [
      eyebrow('Proximity · Please confirm'),
      heading(`Your week in ${city}, sorted`),
      para(`Someone (hopefully you) asked for Proximity ${city}: a short, opinionated list of the coolest things happening in ${city} that week, in your inbox every Thursday morning.`),
      button(escapeHtml(confirmUrl), 'Yes, send it to me'),
      panel(checklist([
        'Curated every week from local guides, papers and feeds',
        'Events checked against their sources and dates',
        'Unsubscribe with one click from any issue',
      ])),
      small("Didn't ask for this? Ignore this email and you won't hear from us. The link expires in 7 days."),
    ].join('\n'),
  };
}

/** Escaped "Fri Dec 4, 9pm · Venue · Neighbourhood · Price" line for one pick. */
function pickMeta(item) {
  return [item.when, item.venue, item.neighborhood, item.price].filter(Boolean).map(escapeHtml).join(' &nbsp;·&nbsp; ');
}

/**
 * One weekly issue.
 * @param {{city: object, guide: object, sections: {label: string, items: object[]}[], period: string,
 *          guideUrl: string, signupUrl: string, welcome?: boolean}} args
 *   `sections` comes from groupItems() in proximityShared.js; `period` from formatPeriod().
 */
export function proximityIssueEmail({ city, guide, sections, period, guideUrl, signupUrl, welcome = false }) {
  const name = escapeHtml(city.name);
  const picks = sections
    .map((section) => [
      subheading(escapeHtml(section.label)),
      ...section.items.map((item) => {
        const meta = pickMeta(item);
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;"><tr><td style="font-family:${SANS_STACK};">
<p style="margin:0 0 4px;font-size:16px;line-height:1.4;font-weight:700;"><a href="${escapeHtml(item.url)}" target="_blank" style="color:#1C1917;text-decoration:none;">${escapeHtml(item.title)}</a></p>
${meta ? `<p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#78716C;">${meta}</p>` : ''}
<p style="margin:0 0 4px;font-size:15px;line-height:1.6;color:#44403C;">${escapeHtml(item.description)}</p>
<p style="margin:0;font-size:12px;line-height:1.5;color:#A8A29E;">via <a href="${escapeHtml(item.source_url)}" target="_blank" style="color:#A8A29E;">${escapeHtml(item.source_name)}</a></p>
</td></tr></table>`;
      }),
    ].join('\n'))
    .join('\n');

  return {
    subject: `${city.name} this week: ${guide.headline}`,
    preheader: guide.intro,
    html: [
      eyebrow(`Proximity · ${name} · ${escapeHtml(period)}`),
      heading(escapeHtml(guide.headline)),
      welcome ? para(`Welcome to Proximity ${name}. Here's this week's issue; the next one lands Thursday morning.`, { muted: true, size: 14 }) : '',
      para(escapeHtml(guide.intro)),
      divider(),
      picks,
      divider(),
      panel([
        `<p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:20px;line-height:1.3;color:#1C1917;">Going somewhere? Your people will know.</p>`,
        `<p style="margin:0 0 14px;">Proximity is made by <strong>Waldo</strong>. Connect your Google Calendar and Waldo finds your trips. On the day you land, it emails the people you choose ("Maya is in Lisbon, Dec 10&ndash;14"), so friends who live there know you're in town. No posting, no algorithm, and you can see who got it.</p>`,
        `<a href="${escapeHtml(signupUrl)}" target="_blank" style="font-weight:600;color:#E0243A;">Try Waldo &rarr;</a>`,
      ].join('')),
      small(`Read it on the web, and past issues, at <a href="${escapeHtml(guideUrl)}" style="color:inherit;">${escapeHtml(guideUrl.replace(/^https?:\/\//, ''))}</a>. Picks are researched and written by AI from local sources; check details with the venue before you go.`),
    ].filter(Boolean).join('\n'),
  };
}

const memberCountText = (n) => `${n} member${n === 1 ? '' : 's'}`;

/** A group's icon above its name in group emails (or nothing). */
function groupIconHtml(icon, name) {
  if (!icon) return '';
  return `<img src="${escapeHtml(icon)}" alt="${escapeHtml(name)}" width="64" height="64" style="display:block;width:64px;height:64px;border-radius:16px;object-fit:cover;margin:0 0 16px;" />`;
}

/**
 * An admin invited someone to a group by email (functions/groupNotify).
 * `joinUrl` carries a one-time token that lets them in without approval.
 * @param {{inviterName: string, groupName: string, groupIcon?: string, description?: string, memberCount?: number, note?: string, joinUrl: string}} args
 */
export function groupInviteEmail({ inviterName, groupName, groupIcon, description, memberCount = 0, note, joinUrl }) {
  const inviter = escapeHtml(inviterName);
  const group = escapeHtml(groupName);
  return {
    subject: `${inviterName} invited you to ${groupName} on Waldo`,
    preheader: note ? captionSnippet(note, 90) : `Join ${groupName} to see what everyone's up to.`,
    html: [
      groupIconHtml(groupIcon, groupName),
      eyebrow('Group invite'),
      heading(`Join ${group}`),
      para(`${inviter} invited you to <strong>${group}</strong> on Waldo${memberCount > 1 ? `, with ${memberCountText(memberCount)}` : ''}.`),
      note ? panel(para(escapeHtml(note).replace(/\r?\n/g, '<br />'))) : '',
      description ? para(escapeHtml(description), { muted: true, size: 14 }) : '',
      button(escapeHtml(joinUrl), `Join ${group}`),
      para('Members share photo updates with the group, and can choose to show which city they&rsquo;re in on the group map.', { muted: true, size: 14 }),
      small("Don't know them? Ignore this email and nothing happens."),
    ].filter(Boolean).join('\n'),
  };
}

/**
 * Someone asked to join a group that needs approval; sent to its admins.
 * @param {{requesterName: string, groupName: string, message?: string, reviewUrl: string, pendingCount?: number}} args
 */
export function groupRequestEmail({ requesterName, groupName, message, reviewUrl, pendingCount = 1 }) {
  const who = escapeHtml(requesterName);
  const group = escapeHtml(groupName);
  return {
    subject: `${requesterName} asked to join ${groupName}`,
    preheader: message ? captionSnippet(message, 90) : 'Approve or decline on Waldo.',
    html: [
      eyebrow('Request to join'),
      heading(`${who} wants to join ${group}`),
      message ? panel(para(`&ldquo;${escapeHtml(message).replace(/\r?\n/g, '<br />')}&rdquo;`)) : '',
      pendingCount > 1 ? para(`${pendingCount} requests are waiting in all.`, { muted: true, size: 14 }) : '',
      button(escapeHtml(reviewUrl), 'Review requests'),
      small("You're getting this because you're an admin of this group."),
    ].filter(Boolean).join('\n'),
  };
}

/**
 * An admin approved someone's request to join.
 * @param {{groupName: string, groupIcon?: string, groupUrl: string}} args
 */
export function groupApprovedEmail({ groupName, groupIcon, groupUrl }) {
  const group = escapeHtml(groupName);
  return {
    subject: `You're in: ${groupName}`,
    preheader: `Your request to join ${groupName} was approved.`,
    html: [
      groupIconHtml(groupIcon, groupName),
      eyebrow('Welcome'),
      heading(`You're in ${group}`),
      para('Your request was approved. Updates members post to the group now show up in your Updates on Waldo, and you can post there too.'),
      button(escapeHtml(groupUrl), `Open ${group}`),
    ].join('\n'),
  };
}

/**
 * Waldo Pro: "your domain is live", sent once to the owner when both the
 * email and web records check out (functions/checkCustomDomains).
 */
export function customDomainLiveEmail({ firstName, domain, fromAddress, siteUrl }) {
  const site = String(siteUrl || 'https://waldo.community').replace(/\/$/, '');
  const host = escapeHtml(domain);
  return {
    subject: `${domain} is live`,
    preheader: `Your updates now come from ${fromAddress}.`,
    html: [
      eyebrow('Your own domain'),
      heading(`${host} is live`),
      para(`${firstName ? `Nice one, ${escapeHtml(firstName)}. ` : ''}From now on your updates, invites and &ldquo;Where are you?&rdquo; requests come from <strong>${escapeHtml(fromAddress)}</strong>, in your name, and their links open on <a href="https://${host}/" style="color:inherit;">${host}</a>.`),
      panel(checklist([
        'Replies still go straight to your own inbox.',
        `<a href="https://${host}/" style="color:inherit;">${host}</a> shows your Waldo page.`,
        'Every email says &ldquo;Powered by Waldo&rdquo; at the bottom.',
      ])),
      button(`${site}/Updates`, 'Share an update'),
      small(`Change the address or disconnect the domain any time from your <a href="${site}/Profile" style="color:inherit;">profile</a>.`),
    ].join('\n'),
  };
}
