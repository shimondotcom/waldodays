import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { wordmarkHtml } from '@/proximity/render';

const SIGN_UP = '/login?mode=signup&utm_source=proximity&utm_medium=web&utm_campaign=header';

/** Sets the page title and description (the server-rendered page already has them; this keeps them right on client-side navigation). */
export function usePageMeta(title, description) {
  useEffect(() => {
    if (!title) return undefined;
    document.title = title;
    const meta = document.querySelector('meta[name="description"]');
    const before = meta?.getAttribute('content');
    if (meta && description) meta.setAttribute('content', description);
    return () => {
      document.title = 'Waldo';
      if (meta && before) meta.setAttribute('content', before);
    };
  }, [title, description]);
}

// Header and footer of every Proximity page. api/proximity.js writes the same
// markup for the server-rendered pages; keep them in sync.
export default function ProximityShell({ children }) {
  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <header className="border-b border-gray-200" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span dangerouslySetInnerHTML={{ __html: wordmarkHtml() }} />
            <span className="hidden sm:inline text-sm text-gray-400">by</span>
            <Link to="/" aria-label="Waldo home" className="hidden sm:inline"><Logo className="h-5" /></Link>
          </div>
          <Link to={SIGN_UP} className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">
            Try Waldo
          </Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
