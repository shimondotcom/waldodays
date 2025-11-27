import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { base44 } from '@/api/base44Client';
import { MapPin, Globe, Share2, Radio, Menu, X, User } from 'lucide-react';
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
        } else if (currentPageName !== 'Home') {
          // Redirect to home if not authenticated and not on home page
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
      {/* Beta Banner */}
      <div className="bg-[#E53935] text-white text-center text-xs py-1 font-medium tracking-wide">
        Currently in Beta
      </div>

      <div className="flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-48 min-h-[calc(100vh-24px)] bg-white border-r border-gray-100">
          {/* Logo */}
          <Link to={createPageUrl('Location')} className="flex items-center gap-2 px-6 py-6">
            <div className="w-8 h-8 bg-[#E53935] rounded-lg flex items-center justify-center">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg tracking-tight">WALDO</span>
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
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-h-[calc(100vh-24px)]">
          {/* Top Bar */}
          <header className="bg-white border-b border-gray-100 px-4 md:px-6 py-3 flex items-center justify-between">
            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Mobile Logo */}
            <Link to={createPageUrl('Location')} className="md:hidden flex items-center gap-2">
              <div className="w-7 h-7 bg-[#E53935] rounded-lg flex items-center justify-center">
                <MapPin className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-gray-900 tracking-tight">WALDO</span>
            </Link>

            {/* Spacer for desktop */}
            <div className="hidden md:block flex-1" />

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

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <div className="md:hidden bg-white border-b border-gray-100 px-4 py-4">
              <nav className="space-y-1">
                {navItems.map((item) => (
                  <Link
                    key={item.name}
                    to={createPageUrl(item.page)}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                      isActivePage(item.page)
                        ? "text-[#E53935] bg-red-50"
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
              </nav>
            </div>
          )}

          {/* Page Content */}
          <div className="p-4 md:p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}