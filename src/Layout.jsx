import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createPageUrl } from './utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Share2, Users, User, Shield, Globe, ChevronLeft } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const navItems = [
  { name: 'Location', icon: MapPin, page: 'Location' },
  { name: 'Connections', icon: Users, page: 'Connections' },
  { name: 'Map', icon: Globe, page: 'map', path: '/map' },
  { name: 'Share', icon: Share2, page: 'Share' },
];

const ROOT_TABS = ['Location', 'Connections', 'map', 'Share'];

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isRootTab = ROOT_TABS.includes(currentPageName);
  const canGoBack = !isRootTab && window.history.length > 1;

  const handleTabClick = (tabPageName) => {
    if (currentPageName === tabPageName) {
      // Navigate to root URL for this tab
      const tabPage = navItems.find(item => item.page === tabPageName);
      if (tabPage) {
        navigate(tabPage.path || createPageUrl(tabPage.page));
      }
    }
  };

  useEffect(() => {
    const loadUser = async () => {
      try {
        const isAuth = await base44.auth.isAuthenticated();
        setIsAuthenticated(isAuth);
        if (isAuth) {
          const userData = await base44.auth.me();
          setUser(userData);
        } else if (currentPageName !== 'Home') {
          window.location.replace(createPageUrl('Home'));
          return;
        }
        setIsAuthChecked(true);
      } catch (e) {
        setIsAuthChecked(true);
      }
    };
    loadUser();
  }, [currentPageName]);

  const isActivePage = (pageName) => currentPageName === pageName;

  if (currentPageName === 'Home') {
    return <>{children}</>;
  }

  if (!isAuthChecked || !isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-48 min-h-[calc(100vh-24px)] bg-white border-r border-gray-100">
          <Link to={createPageUrl('Location')} className="flex flex-col items-center px-6 py-6 gap-2">
            <img 
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" 
              alt="Waldo" 
              className="h-12"
            />
            <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">in beta</span>
          </Link>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={item.path || createPageUrl(item.page)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                  isActivePage(item.page)
                    ? "text-[#E53935]"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                )}
              >
                <item.icon className={cn(
                  "w-5 h-5",
                  isActivePage(item.page) ? "text-[#E53935]" : "text-gray-400"
                )} />
                {item.name}
              </Link>
            ))}

            {user?.role === 'admin' && (
              <Link
                to={createPageUrl('AdminDashboard')}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all mt-6",
                  isActivePage('AdminDashboard')
                    ? "text-[#E53935] bg-red-50"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                )}
              >
                <Shield className={cn(
                  "w-5 h-5",
                  isActivePage('AdminDashboard') ? "text-[#E53935]" : "text-gray-400"
                )} />
                Admin
              </Link>
            )}
          </nav>
          
          <div className="p-6 border-t border-gray-100"></div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-h-[calc(100vh-24px)]">
          {/* Mobile Header */}
          <header className="md:hidden bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between sticky top-0 z-30" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            {canGoBack ? (
              <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-gray-600 -ml-1">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-sm font-medium">Back</span>
              </button>
            ) : (
              <Link to={createPageUrl('Location')} className="flex items-center gap-2">
                <img 
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" 
                  alt="Waldo" 
                  className="h-10"
                />
                <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">in beta</span>
              </Link>
            )}
            <Link to={createPageUrl('Profile')}>
              <Avatar className="w-9 h-9 border-2 border-gray-100">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback className="bg-gray-100 text-gray-600">
                  <User className="w-4 h-4" />
                </AvatarFallback>
              </Avatar>
            </Link>
          </header>

          <div className="p-4 md:p-6 pb-24">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-[9999] w-full shadow-[0_-1px_2px_rgba(0,0,0,0.05)]" style={{paddingBottom: 'env(safe-area-inset-bottom)'}}>
        <div className="flex flex-row justify-around items-center h-16">
          {navItems.map((item) => (
            <Link
              key={item.name}
              to={item.path || createPageUrl(item.page)}
              onClick={() => handleTabClick(item.page)}
              className="flex flex-col items-center justify-center gap-1 flex-1 h-full"
            >
              <item.icon className={cn(
                "w-5 h-5 transition-colors",
                isActivePage(item.page) ? "text-[#E53935]" : "text-gray-400"
              )} />
              <span className={cn(
                "text-[10px] font-medium",
                isActivePage(item.page) ? "text-[#E53935]" : "text-gray-400"
              )}>{item.name}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}