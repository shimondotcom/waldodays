import { useEffect, useRef, useState } from 'react';
import { waldo } from '@/api/waldoClient';
import { cn } from '@/lib/utils';
import SignatureCard from '@/components/share/SignatureCard';
import ProfileLinkCard from '@/components/share/ProfileLinkCard';
import ConnectedAccounts, { useConnectedAccounts } from '@/components/share/ConnectedAccounts';
import EmbedCard from '@/components/share/EmbedCard';
import { PAGE_WIDTH } from '@/lib/pageWidth';
import { createPageUrl } from '../utils';

function generateProfileId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 10; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

// Everywhere your city can show up. On a wide screen: what you copy (signature,
// profile link) on the left, the accounts Waldo updates for you on the right.
// On phones, tablets and in the iPhone app it's one column in the same order.
export default function Share() {
  const [user, setUser] = useState(null);
  const loaded = useRef(false);
  const accounts = useConnectedAccounts(!!user);

  useEffect(() => {
    if (loaded.current) return; // never make two profile ids
    loaded.current = true;
    const load = async () => {
      const isAuth = await waldo.auth.isAuthenticated();
      if (!isAuth) { window.location.replace(createPageUrl('Home')); return; }
      const me = await waldo.auth.me();
      if (!me.profile_id) {
        me.profile_id = generateProfileId();
        await waldo.auth.updateMe({ profile_id: me.profile_id });
      }
      setUser(me);
    };
    load();
  }, []);

  if (!user) return null;

  const slug = user.username || user.profile_id;
  const showAccounts = accounts.isLoading || accounts.any;

  return (
    <div className={cn('space-y-5', showAccounts ? PAGE_WIDTH : 'max-w-2xl mx-auto')}>
      <div className={cn('grid gap-5 items-start', showAccounts && 'min-[1100px]:grid-cols-2')}>
        <div className="min-w-0 space-y-5">
          <SignatureCard
            profileId={user.profile_id}
            slug={slug}
            name={(user.display_name || user.full_name || '').split(' ')[0]}
          />
          <ProfileLinkCard slug={slug} showsTravel={user.travel_history_public === true} />
        </div>
        {showAccounts && <ConnectedAccounts user={user} accounts={accounts} />}
      </div>
      <EmbedCard user={user} />
    </div>
  );
}
