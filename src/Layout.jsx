import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createPageUrl } from './utils';
import { useAuth } from '@/lib/AuthContext';
import { MapPin, Share2, Users, Shield, Globe, ChevronLeft, Newspaper } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import Logo from '@/components/Logo';
import { waldo, isLoggingOut } from '@/api/waldoClient';
import { useQueryClient } from '@tanstack/react-query';
import { connectionsWithStatusQuery } from '@/lib/connectionsQuery';
import { groupSearchQuery, myGroupsQuery, usePendingGroupRequests } from '@/lib/groups';
import { prefetchUpdates } from '@/lib/updatesQuery';

// Updates sits in the middle of the phone tab bar.
const navItems = [
  { name: 'Location', icon: MapPin, page: 'Location' },
  { name: 'Connections', icon: Users, page: 'Connections' },
  { name: 'Updates', icon: Newspaper, page: 'Updates' },
  { name: 'Map', icon: Globe, page: 'map', path: '/map' },
  { name: 'Share', icon: Share2, page: 'Share' },
];

const ROOT_TABS = navItems.map((item) => item.page);


// Pages that work without signing in (unsubscribe links come from emails).
// A group's page is public too, but signed-in members get the app around it.
const PUBLIC_PAGES = ['Home', 'Unsubscribe', 'Group'];
const PUBLIC_WITH_APP = ['Group'];

// Pages under a tab that isn't their own name.
const TAB_FOR_PAGE = { Groups: 'Connections', Group: 'Connections' };

export default function Layout({ children, currentPageName }) {
  const { user, isAuthenticated, isLoadingAuth, checkAppState } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isRootTab = ROOT_TABS.includes(currentPageName);
  const canGoBack = !isRootTab && window.history.length > 1;
  const isPublicPage = PUBLIC_PAGES.includes(currentPageName);
  const bare = isPublicPage && !(PUBLIC_WITH_APP.includes(currentPageName) && isAuthenticated);
  const isFirstRender = useRef(true);
  const pendingRequests = usePendingGroupRequests(isAuthenticated ? user?.id : null);
  const badgeFor = (page) => (page === 'Connections' ? pendingRequests : 0);

  const handleTabClick = (tabPageName) => {
    if (currentPageName === tabPageName) {
      // Navigate to root URL for this tab
      const tabPage = navItems.find(item => item.page === tabPageName);
      if (tabPage) {
        navigate(tabPage.path || createPageUrl(tabPage.page));
      }
    }
  };

  // Keep the user's time zone current (from the browser), so emails timed to
  // local time, like the Sunday "share your week" reminder, arrive at the
  // right hour.
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    let zone;
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    if (zone && zone !== user.timezone) {
      waldo.auth.updateMe({ timezone: zone }).catch(() => {});
    }
  }, [isAuthenticated, user?.id, user?.timezone]);

  // Load the Connections and Updates tabs in the background once signed in,
  // so they open with data (and the People edge function is already warm).
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    const id = setTimeout(() => {
      queryClient.prefetchQuery(connectionsWithStatusQuery);
      queryClient.prefetchQuery(myGroupsQuery(user.id));
      queryClient.prefetchQuery(groupSearchQuery());
      prefetchUpdates(queryClient, user.id);
    }, 1500);
    return () => clearTimeout(id);
  }, [isAuthenticated, user?.id, queryClient]);

  // Send signed-out visitors home from private pages.
  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated && !isPublicPage && !isLoggingOut()) {
      const next = window.location.pathname + window.location.search;
      window.location.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [isLoadingAuth, isAuthenticated, isPublicPage]);

  // New accounts start on Updates, where the first-run tour and Get started
  // card live, wherever sign-in sent them. Once per browser session, so
  // someone who leaves Updates isn't bounced back. A group page is left
  // alone: following an invite link there is the point.
  useEffect(() => {
    if (!user?.id || user.has_seen_tutorial || isPublicPage) return;
    const key = `waldo_first_run_${user.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    if (currentPageName !== 'Updates') navigate('/Updates', { replace: true });
  }, [user?.id, user?.has_seen_tutorial, currentPageName, isPublicPage, navigate]);

  // Refresh the signed-in user in the background on navigation (e.g. to pick
  // up a new avatar) without hiding the page while it loads.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (isAuthenticated) checkAppState();
  }, [location.pathname]);

  const isActivePage = (pageName) => currentPageName === pageName || TAB_FOR_PAGE[currentPageName] === pageName;

  if (bare) {
    return <>{children}</>;
  }

  if (isLoadingAuth || !isAuthenticated) {
    return null;
  }

  const displayName = user?.display_name || user?.full_name || user?.email;
  const initials = (displayName || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-paper">
      <div className="flex">
        {/* Desktop sidebar */}
        <aside className="hidden md:flex flex-col w-60 shrink-0 h-screen supports-[height:100dvh]:h-dvh sticky top-0 border-r border-gray-200/80 bg-paper">
          <Link to={createPageUrl('Location')} className="flex items-center gap-2 px-6 h-20">
            <Logo className="h-8" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 border border-gray-200 px-1.5 py-0.5 rounded-full">Beta</span>
          </Link>

          <nav className="flex-1 px-3 space-y-1" aria-label="Main">
            {navItems.map((item) => (
              <SidebarLink key={item.name} item={item} active={isActivePage(item.page)} badge={badgeFor(item.page)} />
            ))}
            {user?.role === 'admin' && (
              <div className="pt-6">
                <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-400">Manage</p>
                <SidebarLink item={{ name: 'Admin', icon: Shield, page: 'AdminDashboard' }} active={isActivePage('AdminDashboard')} />
              </div>
            )}
          </nav>

          <div className="p-3 border-t border-gray-200/80">
            <Link
              to={createPageUrl('Profile')}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                isActivePage('Profile') ? "bg-surface shadow-sm ring-1 ring-gray-200/80" : "hover:bg-gray-100"
              )}
            >
              <Avatar className="w-9 h-9">
                <AvatarImage src={user?.avatar} alt="" />
                <AvatarFallback className="bg-ink text-paper text-sm font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink truncate">{displayName}</p>
                <p className="text-xs text-gray-500 truncate">Profile & settings</p>
              </div>
            </Link>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0 min-h-screen">
          {/* Mobile header */}
          <header
            className="md:hidden bg-paper/90 backdrop-blur-md border-b border-gray-200/80 px-4 sticky top-0 z-30"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
          >
            <div className="h-14 flex items-center justify-between">
              {canGoBack ? (
                <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-gray-700 -ml-1.5 py-2 pr-2">
                  <ChevronLeft className="w-5 h-5" />
                  <span className="text-sm font-medium">Back</span>
                </button>
              ) : (
                <Link to={createPageUrl('Location')} className="flex items-center gap-2">
                  <Logo className="h-7" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 border border-gray-200 px-1.5 py-0.5 rounded-full">Beta</span>
                </Link>
              )}
              <Link to={createPageUrl('Profile')} aria-label="Profile">
                <Avatar className="w-8 h-8 ring-2 ring-surface shadow-sm">
                  <AvatarImage src={user?.avatar} alt="" />
                  <AvatarFallback className="bg-ink text-paper text-xs font-semibold">{initials}</AvatarFallback>
                </Avatar>
              </Link>
            </div>
          </header>

          <div className="px-4 pt-4 pb-28 md:px-8 md:pt-8 md:pb-12">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        className="bottom-nav md:hidden fixed bottom-0 inset-x-0 z-[9999] bg-surface/95 backdrop-blur-md border-t border-gray-200"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Main"
      >
        <div className="flex justify-around items-stretch h-16">
          {navItems.map((item) => {
            const active = isActivePage(item.page);
            return (
              <Link
                key={item.name}
                to={item.path || createPageUrl(item.page)}
                onClick={() => handleTabClick(item.page)}
                data-tour={`nav-${item.page}`}
                aria-current={active ? 'page' : undefined}
                className="relative flex flex-col items-center justify-center gap-1 flex-1"
              >
                <span className={cn('absolute top-0 h-0.5 w-8 rounded-full transition-colors', active ? 'bg-brand' : 'bg-transparent')} />
                <span className="relative">
                  <item.icon className={cn('w-5 h-5 transition-colors', active ? 'text-brand' : 'text-gray-400')} strokeWidth={active ? 2.25 : 2} />
                  <NavBadge count={badgeFor(item.page)} className="absolute -top-1.5 -right-2.5" />
                </span>
                <span className={cn('text-[10px] font-medium', active ? 'text-ink' : 'text-gray-500')}>{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

// Join requests waiting for this admin to review.
function NavBadge({ count, className }) {
  if (!count) return null;
  return (
    <span
      className={cn('min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[10px] font-semibold leading-[18px] text-center', className)}
      aria-label={`${count} ${count === 1 ? 'request' : 'requests'} to join your groups`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function SidebarLink({ item, active, badge }) {
  return (
    <Link
      to={item.path || createPageUrl(item.page)}
      data-tour={`nav-${item.page}`}
      aria-current={active ? 'page' : undefined}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all",
        active
          ? "bg-surface text-ink shadow-sm ring-1 ring-gray-200/80"
          : "text-gray-600 hover:text-ink hover:bg-gray-100"
      )}
    >
      <item.icon className={cn("w-[18px] h-[18px]", active ? "text-brand" : "text-gray-400")} />
      {item.name}
      <NavBadge count={badge} className="ml-auto" />
    </Link>
  );
}
