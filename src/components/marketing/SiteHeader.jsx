import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import Logo from '@/components/Logo';
import LanguageMenu from '@/components/LanguageMenu';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { HOME_FEATURES, MENU_FEATURES } from '@/content/features';
import { useAuth } from '@/lib/AuthContext';
import { cn } from '@/lib/utils';
import { SIGN_IN, SIGN_UP } from './parts';
import { t } from '@/lib/i18n';

const NAV = [
  ...MENU_FEATURES.filter((f) => !HOME_FEATURES.includes(f)).map((f) => ({ to: f.path, label: t(f.name) })),
  { to: '/pricing', label: t('Pricing') },
];

// Header for the homepage and the feature pages.
export default function SiteHeader() {
  const { isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const close = () => setMenuOpen(false);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-colors duration-300',
        scrolled || menuOpen ? 'bg-paper/85 backdrop-blur-md border-b border-gray-200/70' : 'border-b border-transparent'
      )}
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0" aria-label={t('Waldo home')}>
          <Logo className="h-8" loading="eager" fetchPriority="high" />
        </Link>

        <nav className="hidden md:flex items-center gap-6 lg:gap-8 text-sm whitespace-nowrap text-gray-600" aria-label={t('Main')}>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger className="group inline-flex items-center gap-1 rounded hover:text-ink data-[state=open]:text-ink transition-colors">
              {t('Features')}{' '}<ChevronDown className="w-4 h-4 transition-transform group-data-[state=open]:rotate-180" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={12} className="w-80 rounded-2xl border-gray-200 bg-surface p-2">
              {HOME_FEATURES.map((f) => (
                <DropdownMenuItem key={f.path} asChild className="rounded-xl p-3 cursor-pointer focus:bg-gray-100">
                  <Link to={f.path} className="!block">
                    <span className="block text-sm font-medium text-ink">{t(f.name)}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-gray-500">{t(f.summary)}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="hover:text-ink transition-colors">{n.label}</Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0 whitespace-nowrap">
          <LanguageMenu />
          {isAuthenticated ? (
            <Link to="/Dashboard" className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">{t('Open Waldo')}</Link>
          ) : (
            <>
              <Link to={SIGN_IN} className="text-sm font-medium text-gray-700 hover:text-ink px-3 py-2 rounded-full transition-colors">{t('Sign in')}</Link>
              <Link to={SIGN_UP} className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">{t('Get started')}</Link>
            </>
          )}
        </div>

        <div className="md:hidden flex items-center">
          <LanguageMenu />
          <button
            className="-me-2 p-2 rounded-full text-gray-700 hover:bg-gray-100 transition-colors"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? t('Close menu') : t('Open menu')}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-gray-200/70 px-4 pb-6 pt-2">
          <nav className="flex flex-col" aria-label={t('Main')}>
            {[...HOME_FEATURES.map((f) => ({ to: f.path, label: t(f.name) })), ...NAV].map((n) => (
              <Link key={n.to} to={n.to} onClick={close} className="py-3 text-base text-gray-700 border-b border-gray-100">{n.label}</Link>
            ))}
          </nav>
          <div className="grid grid-cols-2 gap-3 mt-5">
            {isAuthenticated ? (
              <Link to="/Dashboard" className="col-span-2 text-center text-sm font-medium bg-ink text-paper rounded-full py-2.5">{t('Open Waldo')}</Link>
            ) : (
              <>
                <Link to={SIGN_IN} className="text-center text-sm font-medium border border-gray-300 rounded-full py-2.5">{t('Sign in')}</Link>
                <Link to={SIGN_UP} className="text-center text-sm font-medium bg-ink text-paper rounded-full py-2.5">{t('Get started')}</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
