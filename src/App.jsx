import './App.css'
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import ThemeProvider from '@/lib/ThemeProvider'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, Outlet, Navigate, matchPath, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import PublicProfile from './pages/PublicProfile';
import FriendsMap from './pages/FriendsMap';
import Groups from './pages/Groups';
import Group from './pages/Group';
import FriendLocationRequest from './pages/FriendLocationRequest';
import NotFound from './pages/NotFound';
import TwitterCallback from './pages/TwitterCallback';
import GoogleCallback from './pages/GoogleCallback';
import Share from './pages/Share';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import FollowConfirm from './pages/FollowConfirm';
import Pricing from './pages/Pricing';
import ProximityIndex from './pages/proximity/ProximityIndex';
import ProximityCity from './pages/proximity/ProximityCity';
import ProximityConfirm from './pages/proximity/ProximityConfirm';
import ProximityUnsubscribe from './pages/proximity/ProximityUnsubscribe';
import ProximityAbout from './pages/proximity/ProximityAbout';
import CustomDomainSite from '@/components/CustomDomainSite';
import { onCustomDomain } from '@/lib/customDomain';
import { PRO_ENABLED } from '@/lib/billing';
import { SITE_URL } from '@/lib/native';

// Opened on a Waldo Pro member's own domain (updates.mayacohen.com)? Decided once per page load.
const CUSTOM_DOMAIN = onCustomDomain();
// Pro is off for now: links in emails already sent from a member's domain
// (unsubscribe, profile) open the same page on Waldo instead.
if (CUSTOM_DOMAIN && !PRO_ENABLED && typeof window !== 'undefined') {
  const { pathname, search, hash } = window.location;
  window.location.replace(`${SITE_URL}${pathname === '/' ? '/' : pathname}${search}${hash}`);
}

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = Pages[mainPageKey];

// Every page that renders inside the shared Layout: [path, pageName, Component].
const LAYOUT_ROUTES = [
  ['/', mainPageKey, MainPage],
  ...Object.entries(Pages).map(([name, Page]) => [`/${name}`, name, Page]),
  ['/Share', 'Share', Share],
  ['/map', 'map', FriendsMap],
  ['/Groups', 'Groups', Groups],
  ['/g/:slug', 'Group', Group],
];

// Group links from the previous version of Waldo: /group-invite?groupId=<id>.
const OldGroupInvite = () => {
  const id = new URLSearchParams(useLocation().search).get('groupId');
  return <Navigate to={id ? `/g/${encodeURIComponent(id)}` : '/Groups'} replace />;
};

// Rendered once for all layout routes, so the Layout (sidebar, header, bottom
// nav) stays mounted across navigation and only the page content swaps.
// Previously each navigation remounted the whole Layout, which blanked the
// screen while it re-checked auth.
const LayoutShell = () => {
  const location = useLocation();
  const match = LAYOUT_ROUTES.find(([path]) => matchPath(path, location.pathname));
  const currentPageName = match ? match[1] : mainPageKey;
  if (!Layout) return <Outlet />;
  return (
    <Layout currentPageName={currentPageName}>
      <Outlet />
    </Layout>
  );
};

const AppRoutes = () => (
  <Routes>
    <Route element={<LayoutShell />}>
      {LAYOUT_ROUTES.map(([path, name, Page]) => (
        <Route key={path} path={path} element={<Page />} />
      ))}
    </Route>
    <Route path="/group-invite" element={<OldGroupInvite />} />
    <Route path="/u/:profileId" element={<PublicProfile />} />
    <Route path="/twitter/callback" element={<TwitterCallback />} />
    <Route path="/google/callback" element={<GoogleCallback />} />
    <Route path="/friend-location" element={<FriendLocationRequest />} />
    <Route path="/login" element={<Login />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/privacy" element={<Privacy />} />
    <Route path="/terms" element={<Terms />} />
    <Route path="/pricing" element={<Pricing />} />
    <Route path="/follow/confirm" element={<FollowConfirm />} />
    <Route path="/proximity" element={<ProximityIndex />} />
    <Route path="/proximity/confirm" element={<ProximityConfirm />} />
    <Route path="/proximity/unsubscribe" element={<ProximityUnsubscribe />} />
    <Route path="/proximity/about" element={<ProximityAbout />} />
    <Route path="/proximity/:slug" element={<ProximityCity />} />
    <Route path="/proximity/:slug/:issue" element={<ProximityCity />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth } = useAuth();

  // Don't block the home page or the sign-in pages with a spinner
  const path = window.location.pathname.toLowerCase();
  const noSpinner = ['/', '/login', '/reset-password', '/privacy', '/terms', '/follow/confirm', '/pricing'].includes(path)
    || path.startsWith('/proximity');
  if (!noSpinner && isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Render the main app
  return <AppRoutes />;
};


function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            {CUSTOM_DOMAIN ? <CustomDomainSite /> : <AuthenticatedApp />}
          </Router>
          <Toaster />
          <SonnerToaster position="top-center" />
        </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
