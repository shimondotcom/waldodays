import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createPageUrl } from './utils';
import { useAuth } from '@/lib/AuthContext';
import { CalendarDays, List, Share2, Users, Shield, ChevronLeft, CircleUser } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import Logo from '@/components/Logo';
import { waldo, isLoggingOut } from '@/api/waldoClient';
import { useQueryClient } from '@tanstack/react-query';
import { connectionsWithStatusQuery } from '@/lib/connectionsQuery';

// Waldo is a days tracker first. Updates and the map still work by
// link but aren't in the nav (see the pivot plan, Dec 2026).
// The same tabs as the iPhone app (mobile/src/TabBar.js), with Days, the main
// screen, in the middle of the phone tab bar. Trips stays at /Location, the
// path the app's Trips tab opens.
const daysItem = { name: 'Days', icon: CalendarDays, page: 'Days' };
const tripsItem = { name: 'Trips', icon: List, page: 'Location' };
const peopleItem = { name: 'People', icon: Users, page: 'Connections' };
const shareItem = { name: 'Share', icon: Share2, page: 'Share' };
const profileItem = { name: 'Profile', icon: CircleUser, page: 'Profile' };

// Phone tab bar: Days in the middle. Desktop sidebar: Days first; Profile
// sits at the bottom of the sidebar.
const tabItems = [tripsItem, peopleItem, daysItem, shareItem, profileItem];
const navItems = [daysItem, tripsItem, peopleItem, shareItem];

const ROOT_TABS = tabItems.map((item) => item.page);

// Pages inside a tab, so that tab stays lit (the calendar opens from Days).
const TAB_OF = { Calendar: 'Days' };


// Pages that work without signing in (unsubscribe links come from emails).
const PUBLIC_PAGES = ['Home', 'Unsubscribe'];

export default function Layout({ children, currentPageName }) {
  const { user, isAuthenticated, isLoadingAuth, checkAppState } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isRootTab = ROOT_TABS.includes(currentPageName);
  const canGoBack = !isRootTab && window.history.length > 1;
  const isPublicPage = PUBLIC_PAGES.includes(currentPageName);
  const bare = isPublicPage;
  const isFirstRender = useRef(true);

  const handleTabClick = (tabPageName) => {
    if (currentPageName === tabPageName) {
      // Navigate to root URL for this tab
      const tabPage = tabItems.find(item => item.page === tabPageName);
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

  // Refresh the signed-in user in the background on navigation (e.g. to pick
  // up a new avatar) without hiding the page while it loads.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (isAuthenticated) checkAppState();
  }, [location.pathname]);

  const isActivePage = (pageName) => (TAB_OF[currentPageName] || currentPageName) === pageName;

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
          <Link to={createPageUrl('Days')} className="flex items-center gap-2 px-6 h-20">
            <Logo className="h-8" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 border border-gray-200 px-1.5 py-0.5 rounded-full">Beta</span>
          </Link>

          <nav className="flex-1 px-3 space-y-1" aria-label="Main">
            {navItems.map((item) => (
              <SidebarLink key={item.name} item={item} active={isActivePage(item.page)} />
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
                <Link to={createPageUrl('Days')} className="flex items-center gap-2">
                  <Logo className="h-7" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 border border-gray-200 px-1.5 py-0.5 rounded-full">Beta</span>
                </Link>
              )}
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
          {tabItems.map((item) => {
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
                <item.icon className={cn('w-5 h-5 transition-colors', active ? 'text-brand' : 'text-gray-400')} strokeWidth={active ? 2.25 : 2} />
                <span className={cn('text-[10px] font-medium', active ? 'text-ink' : 'text-gray-500')}>{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function SidebarLink({ item, active }) {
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
    </Link>
  );
}
