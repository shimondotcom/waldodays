import { Link } from 'react-router-dom';
import LanguageMenu from '@/components/LanguageMenu';
import Logo from '@/components/Logo';
import { XLogo } from '@/components/marketing/illustrations';
import { MENU_FEATURES } from '@/content/features';
import { t } from '@/lib/i18n';

// Footer for the public pages (home, legal, unsubscribe...).
// scripts/prerender-legal.mjs writes the same markup for the static legal pages.
export default function SiteFooter() {
  return (
    <footer className="border-t border-gray-200 bg-paper">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 sm:grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label={t('Waldo home')}><Logo className="h-7" /></Link>
          <p className="mt-4 text-sm text-gray-500 max-w-xs leading-relaxed">
            {t('Your calendar knows where you’ll be. Waldo lets your people know too.')}
          </p>
          <a href="https://x.com/WaldoCommunity" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-ink">
            <XLogo className="w-4 h-4" /> {t('Follow @WaldoCommunity')}
          </a>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">{t('Features')}</p>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            {MENU_FEATURES.map((f) => <li key={f.path}><Link to={f.path} className="hover:text-ink">{t(f.name)}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">{t('Product')}</p>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            <li><Link to="/login?mode=signup" className="hover:text-ink">{t('Create an account')}</Link></li>
            <li><Link to="/login" className="hover:text-ink">{t('Sign in')}</Link></li>
            <li><Link to="/pricing" className="hover:text-ink">{t('Pricing')}</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">{t('Legal')}</p>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            <li><a href="/privacy" className="hover:text-ink">{t('Privacy Policy')}</a></li>
            <li><a href="/terms" className="hover:text-ink">{t('Terms of Service')}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-gray-400">
          <LanguageMenu showName align="start" className="-ms-2" />
          <span>© {new Date().getFullYear()} Ageless Industries, LLC</span>
          <Link to="/open-source" className="hover:text-ink">{t('Open source')}</Link>
        </div>
      </div>
    </footer>
  );
}
