// "Invite" = share your public profile link (/u/<username or profile_id>).
// Whoever opens it can subscribe with their email (PublicProfile.jsx →
// subscribeToProfile → confirmFollow), which adds them to your people, so they
// get your updates. Sharing goes through the phone's share sheet
// (navigator.share), so people pick friends in Messages, WhatsApp or Mail from
// their own contacts; Waldo never sees the address book. Without a share sheet
// (most desktop browsers) the message is copied instead.
import { toast } from 'sonner';
import { waldo } from '@/api/waldoClient';
import { linkOrigin } from '@/lib/native';

function newProfileId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

const pendingIds = new Map(); // user id -> Promise<profile id>, so two buttons don't make two ids

/** Your public profile link, creating the profile id the first time. */
export async function profileLink(user) {
  let slug = user.username || user.profile_id;
  if (!slug) {
    if (!pendingIds.has(user.id)) {
      const id = newProfileId();
      pendingIds.set(user.id, waldo.auth.updateMe({ profile_id: id }).then(() => id)
        .catch((err) => { pendingIds.delete(user.id); throw err; }));
    }
    slug = await pendingIds.get(user.id);
  }
  return `${linkOrigin()}/u/${slug}`;
}

export function inviteMessage(user) {
  const first = (user.display_name || user.full_name || '').trim().split(/\s+/)[0];
  return `${first ? `It's ${first}! ` : ''}I'm sharing photos from my week on Waldo. Pop your email in here to get them:`;
}

/**
 * Opens the share sheet with an invite to `url` (from profileLink), or copies it.
 * Call it straight from the tap, with nothing awaited first: Safari only opens
 * the share sheet while the tap is still "fresh".
 * Resolves to 'shared' | 'copied' | 'cancelled'.
 */
export async function shareInvite(user, url) {
  const text = inviteMessage(user);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Get my updates on Waldo', text, url });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      // Refused (e.g. NotAllowedError): fall back to copying.
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast.success('Invite copied', { description: 'Paste it into a message or email to anyone you like.' });
  } catch {
    toast.info('Share this link to invite people', { description: url, duration: 15000 });
  }
  return 'copied';
}
