import { Link } from "react-router-dom";
import Logo from "@/components/Logo";
import { onCustomDomain, waldoHref } from "@/lib/customDomain";

// Shared frame for sign-in, sign-up, password reset and other one-card pages.
export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen bg-paper relative overflow-hidden flex flex-col">
      <div
        className="absolute inset-0 bg-dot-grid [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_65%)] pointer-events-none"
        aria-hidden="true"
      />
      <header className="relative px-4 sm:px-6 h-16 flex items-center" style={{ marginTop: 'env(safe-area-inset-top)' }}>
        {onCustomDomain()
          ? <a href={waldoHref("/")} aria-label="Waldo home"><Logo className="h-8" /></a>
          : <Link to="/" aria-label="Waldo home"><Logo className="h-8" /></Link>}
      </header>

      <main className="relative flex-1 flex items-start sm:items-center justify-center px-4 py-10">
        <div className="w-full max-w-[420px] animate-fade-up">
          <div className="text-center mb-8">
            {Icon && (
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-brand/10 mb-5">
                <Icon className="w-5 h-5 text-brand" aria-hidden="true" />
              </div>
            )}
            <h1 className="font-display text-4xl sm:text-[2.75rem] leading-tight text-ink">{title}</h1>
            {subtitle && <p className="text-gray-600 mt-3 leading-relaxed">{subtitle}</p>}
          </div>
          <div className="bg-surface rounded-3xl shadow-[0_20px_60px_-30px_rgba(28,25,23,0.35)] border border-gray-200 p-6 sm:p-8">
            {children}
          </div>
          {footer && (
            <p className="text-center text-sm text-gray-600 mt-6">{footer}</p>
          )}
        </div>
      </main>

      <footer className="relative px-6 py-6 flex justify-center gap-5 text-xs text-gray-500">
        <a href="/privacy" className="hover:text-ink">Privacy</a>
        <a href="/terms" className="hover:text-ink">Terms</a>
      </footer>
    </div>
  );
}
