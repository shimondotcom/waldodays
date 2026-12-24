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
import NotFound from './pages/NotFound';
import TwitterCallback from './pages/TwitterCallback';
import WorkStatusCallback from './pages/WorkStatusCallback';
import GoogleCallback from './pages/GoogleCallback';
import GoogleAppSignIn from './pages/GoogleAppSignIn';
import Share from './pages/Share';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import FollowConfirm from './pages/FollowConfirm';
import Pricing from './pages/Pricing';
import Feature from './pages/Feature';
import { FEATURES } from './content/features';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = Pages[mainPageKey];

// Every page that renders inside the shared Layout: [path, pageName, Component].
const LAYOUT_ROUTES = [
  ['/', mainPageKey, MainPage],
  ...Object.entries(Pages).map(([name, Page]) => [`/${name}`, name, Page]),
  ['/Share', 'Share', Share],
  ['/map', 'map', FriendsMap],
];

// Groups and "Where are you?" were removed (Dec 2026). Their old links go to
// the homepage.
const OldLink = () => {
  return <Navigate to="/" replace />;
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
    <Route path="/group-invite" element={<OldLink />} />
    <Route path="/g/*" element={<OldLink />} />
    <Route path="/Groups" element={<OldLink />} />
    {/* Days was renamed Dashboard, and the calendar page was folded into it
        (Dec 2026). Emails already sent link to /Days. */}
    <Route path="/Days" element={<Navigate to="/Dashboard" replace />} />
    <Route path="/Calendar" element={<Navigate to="/Dashboard" replace />} />
    <Route path="/u/:profileId" element={<PublicProfile />} />
    <Route path="/twitter/callback" element={<TwitterCallback />} />
    <Route path="/google/callback" element={<GoogleCallback />} />
    <Route path="/status/callback" element={<WorkStatusCallback />} />
    <Route path="/google/app-signin" element={<GoogleAppSignIn />} />
    <Route path="/friend-location" element={<OldLink />} />
    <Route path="/login" element={<Login />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/privacy" element={<Privacy />} />
    <Route path="/terms" element={<Terms />} />
    <Route path="/pricing" element={<Pricing />} />
    {FEATURES.map((f) => <Route key={f.path} path={f.path} element={<Feature feature={f} />} />)}
    <Route path="/follow/confirm" element={<FollowConfirm />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth } = useAuth();

  // Don't block the home page or the sign-in pages with a spinner
  const path = window.location.pathname.toLowerCase();
  const noSpinner = ['/', '/login', '/reset-password', '/privacy', '/terms', '/follow/confirm', '/pricing', ...FEATURES.map((f) => f.path)].includes(path);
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
            <AuthenticatedApp />
          </Router>
          <Toaster />
          <SonnerToaster position="top-center" />
        </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
