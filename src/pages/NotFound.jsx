import { Link } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import Logo from '@/components/Logo';
import { t } from '@/lib/i18n';

export default function NotFound() {
  const { isAuthenticated } = useAuth();
  const home = isAuthenticated ? '/Dashboard' : '/';

  return (
    <div className="min-h-screen bg-paper flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)] pointer-events-none" aria-hidden="true" />
      <header className="relative px-4 sm:px-6 h-16 flex items-center">
        <Link to={home} aria-label={t('Waldo home')}><Logo className="h-8" /></Link>
      </header>
      <main className="relative flex-1 flex items-center justify-center px-6 pb-16">
        <div className="text-center max-w-md animate-fade-up">
          <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-full bg-surface border border-gray-200 shadow-sm">
            <Compass className="w-9 h-9 text-brand animate-[spin_12s_linear_infinite]" />
          </div>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand">{t('Error 404')}</p>
          <h1 className="font-display text-5xl md:text-6xl leading-[1.05] mt-3 text-ink">
            {t('Off the map.')}
          </h1>
          <p className="mt-5 text-gray-600 leading-relaxed">
            {t('We looked in every city we know, but this page isn\'t in any of them. It may have moved, or the link may be mistyped.')}
          </p>
          <Link
            to={home}
            className="inline-flex items-center gap-2 mt-9 h-12 px-7 rounded-full bg-ink text-paper font-medium hover:bg-ink/85 transition-colors"
          >
            {isAuthenticated ? t('Back to my days') : t('Back to Waldo')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
