import { Link } from 'react-router-dom';
import Logo from '@/components/Logo';
import { FEATURES } from '@/content/features';

// Footer for the public pages (home, legal, unsubscribe...).
// scripts/prerender-legal.mjs writes the same markup for the static legal pages.
export default function SiteFooter() {
  return (
    <footer className="border-t border-gray-200 bg-paper">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 sm:grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label="Waldo home"><Logo className="h-7" /></Link>
          <p className="mt-4 text-sm text-gray-500 max-w-xs leading-relaxed">
            Your calendar knows where you’ll be. Waldo lets your people know too.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Features</p>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            {FEATURES.map((f) => <li key={f.path}><Link to={f.path} className="hover:text-ink">{f.name}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Product</p>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            <li><Link to="/login?mode=signup" className="hover:text-ink">Create an account</Link></li>
            <li><Link to="/login" className="hover:text-ink">Sign in</Link></li>
            <li><Link to="/pricing" className="hover:text-ink">Pricing</Link></li>
            <li><a href="https://github.com/shimondotcom/waldodays" target="_blank" rel="noopener noreferrer" className="hover:text-ink">Source code on GitHub</a></li>
            <li><a href="https://x.com/waldocommunity" target="_blank" rel="noopener noreferrer" className="hover:text-ink">@waldocommunity on X</a></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Legal</p>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            <li><a href="/privacy" className="hover:text-ink">Privacy Policy</a></li>
            <li><a href="/terms" className="hover:text-ink">Terms of Service</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 text-xs text-gray-400">
          © {new Date().getFullYear()} Ageless Industries, LLC
        </div>
      </div>
    </footer>
  );
}
