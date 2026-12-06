import { useEffect, useState } from 'react';
import { Loader2, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { profileLink, shareInvite } from '@/lib/invite';

// Opens the phone's share sheet with your invite link (see lib/invite.js).
// The link is ready before the tap, so the share sheet opens straight away.
export default function InviteButton({ user, children = 'Invite', ...props }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!user) return;
    let live = true;
    profileLink(user).then((u) => { if (live) setUrl(u); }).catch(() => {});
    return () => { live = false; };
  }, [user?.id, user?.username, user?.profile_id]);

  return (
    <Button type="button" onClick={() => shareInvite(user, url)} disabled={!url} {...props}>
      {url ? <Share className="w-4 h-4 mr-2" /> : <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
      {children}
    </Button>
  );
}
