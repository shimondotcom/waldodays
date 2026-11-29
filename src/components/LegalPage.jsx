import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/Logo';

// Shared public layout for the Privacy Policy and Terms of Service pages.
// Content lives in src/content/legal.js. scripts/prerender-legal.mjs writes the same
// markup as static HTML at build time; keep the two in sync when changing this layout.
export default function LegalPage({ title, effectiveDate, intro, sections }) {
  useEffect(() => {
    document.title = `${title} – Waldo`;
  }, [title]);

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-gray-100 px-6 py-4">
        <Link to="/" aria-label="Waldo home">
          <Logo className="h-8" />
        </Link>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">{title}</h1>
        <p className="mt-2 text-sm text-gray-500">Effective {effectiveDate}</p>
        {intro.map((p, i) => (
          <p key={i} className="mt-6 text-[15px] leading-7 text-gray-700">{p}</p>
        ))}

        {sections.map((s) => (
          <section key={s.id} id={s.id} className="mt-10">
            <h2 className="text-lg font-semibold text-gray-900">{s.heading}</h2>
            {s.paragraphs?.map((p, i) => (
              <p key={i} className="mt-3 text-[15px] leading-7 text-gray-700">{p}</p>
            ))}
            {s.items && (
              <ul className="mt-3 list-disc pl-5 space-y-2 text-[15px] leading-7 text-gray-700">
                {s.items.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            )}
            {s.after?.map((p, i) => (
              <p key={i} className="mt-3 text-[15px] leading-7 text-gray-700">{p}</p>
            ))}
          </section>
        ))}
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 flex flex-wrap items-center justify-center gap-4 text-xs text-gray-400">
        <span>© {new Date().getFullYear()} Waldo</span>
        <a href="/privacy" className="hover:text-[#E53935]">Privacy Policy</a>
        <a href="/terms" className="hover:text-[#E53935]">Terms of Service</a>
      </footer>
    </div>
  );
}
