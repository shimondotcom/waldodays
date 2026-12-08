import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import PublicProfile from '@/pages/PublicProfile';
import FriendLocationRequest from '@/pages/FriendLocationRequest';
import Unsubscribe from '@/pages/Unsubscribe';
import FollowConfirm from '@/pages/FollowConfirm';
import { resolveCustomDomain } from '@/lib/customDomain';
import { SITE_URL } from '@/lib/native';

// The app on a Waldo Pro member's own domain (updates.mayacohen.com): their page
// at /, and the pages their emails link to. Anything else, and any domain that
// isn't live, goes to the same path on waldo.community.

function toWaldo() {
  const { pathname, search, hash } = window.location;
  window.location.replace(`${SITE_URL}${pathname}${search}${hash}`);
}

function Spinner() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-paper">
      <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
    </div>
  );
}

function ToWaldo() {
  const location = useLocation();
  useEffect(() => { toWaldo(); }, [location.pathname]);
  return <Spinner />;
}

/** The small "Powered by Waldo" badge on every page of a custom domain. */
export function PoweredByWaldo() {
  return (
    <a
      href={`${SITE_URL}/?utm_source=custom_domain&utm_medium=badge`}
      target="_blank"
      rel="noopener"
      className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-surface/95 backdrop-blur px-3.5 py-2 text-xs font-medium text-gray-600 shadow-sm hover:text-ink transition-colors"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      Powered by <span className="font-semibold text-brand">Waldo</span>
    </a>
  );
}

export default function CustomDomainSite() {
  const [site, setSite] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    resolveCustomDomain()
      .then((s) => { if (!cancelled) setSite(s); })
      .catch(() => { if (!cancelled) setSite(null); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (site === null) toWaldo();
    if (site?.display_name) document.title = site.display_name;
  }, [site]);

  if (!site) return <Spinner />;

  return (
    <>
      <Routes>
        <Route path="/" element={<PublicProfile profileId={site.profile_slug} />} />
        <Route path="/u/:profileId" element={<PublicProfile />} />
        <Route path="/friend-location" element={<FriendLocationRequest />} />
        <Route path="/Unsubscribe" element={<Unsubscribe />} />
        <Route path="/follow/confirm" element={<FollowConfirm />} />
        <Route path="*" element={<ToWaldo />} />
      </Routes>
      <PoweredByWaldo />
    </>
  );
}
