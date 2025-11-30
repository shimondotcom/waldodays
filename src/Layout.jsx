import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Globe, Share2, Radio, User, Shield } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const navItems = [
  { name: 'Location', icon: MapPin, page: 'Location' },
  { name: 'Map', icon: Globe, page: 'Map' },
  { name: 'Connections', icon: Share2, page: 'Connections' },
  { name: 'Newsfeed', icon: Radio, page: 'Newsfeed' },
];

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  // mobileMenuOpen state removed
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const isAuth = await base44.auth.isAuthenticated();
        setIsAuthenticated(isAuth);
        if (isAuth) {
          const userData = await base44.auth.me();
          setUser(userData);

          // Check invite verification
          // Skip check for 'Home' and 'EnterInviteCode' pages to prevent loops
          if (currentPageName !== 'Home' && currentPageName !== 'EnterInviteCode') {
              const createdDate = new Date(userData.created_date);
              // Set cutoff to yesterday to ensure anyone signing up today is NOT legacy
              const legacyCutoff = new Date('2025-11-29T00:00:00'); 
              const isLegacy = createdDate < legacyCutoff;
              const isAdmin = userData.role === 'admin';

              // Strict check for invite_verified being explicitly true
              if (userData.invite_verified !== true && !isLegacy && !isAdmin) {
                  window.location.replace(createPageUrl('EnterInviteCode'));
                  return;
              }
          }
        } else if (currentPageName !== 'Home' && currentPageName !== 'EnterInviteCode') {
          // Redirect to home if not authenticated and not on home page (allow EnterInviteCode for now? No, needs auth first)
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

  // Home page has no layout (logged out landing page)
  if (currentPageName === 'Home') {
    return <>{children}</>;
  }

  // Show nothing until auth is checked OR if not authenticated (will redirect)
  if (!isAuthChecked || !isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">


      <div className="flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-48 min-h-[calc(100vh-24px)] bg-white border-r border-gray-100">
          {/* Logo */}
          <Link to={createPageUrl('Location')} className="flex items-center gap-2 px-6 py-6">
            <img 
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" 
              alt="Waldo" 
              className="h-12"
            />
          </Link>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={createPageUrl(item.page)}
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

            {/* Admin Link - Only visible to admins */}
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
          
          <div className="p-6 border-t border-gray-100">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wider text-center">Unlock your world</p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-h-[calc(100vh-24px)]">
          {/* Mobile Header Only */}
          <header className="md:hidden bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
            {/* Mobile Logo */}
            <Link to={createPageUrl('Location')} className="flex items-center gap-2">
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" 
                alt="Waldo" 
                className="h-10"
              />
            </Link>

            {/* User Avatar */}
            <Link to={createPageUrl('Profile')}>
              <Avatar className="w-9 h-9 border-2 border-gray-100">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback className="bg-gray-100 text-gray-600">
                  <User className="w-4 h-4" />
                </AvatarFallback>
              </Avatar>
            </Link>
          </header>

          {/* Page Content */}
          <div className="p-4 md:p-6 pb-24">
            {children}
          </div>

        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-[9999] px-6 pb-safe w-full shadow-[0_-1px_2px_rgba(0,0,0,0.05)]">
        <div className="flex justify-between items-center h-16">
          {navItems.map((item) => (
            <Link
              key={item.name}
              to={createPageUrl(item.page)}
              className="flex flex-col items-center justify-center w-12 h-full space-y-1"
            >
              <item.icon className={cn(
                "w-6 h-6 transition-colors",
                isActivePage(item.page) ? "text-[#E53935]" : "text-gray-400"
              )} />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}