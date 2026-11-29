import { Link } from 'react-router-dom';

// Shared public layout for the Privacy Policy and Terms of Service pages.
// sections: [{ heading, paragraphs?: string[], items?: string[] }]
export default function LegalPage({ title, effectiveDate, intro, sections }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100 px-6 py-4">
        <Link to="/" aria-label="Waldo home">
          <img src="/waldo-logo.png" alt="Waldo" className="h-8" />
        </Link>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">{title}</h1>
        <p className="mt-2 text-sm text-gray-500">Effective {effectiveDate}</p>
        {intro.map((p, i) => (
          <p key={i} className="mt-6 text-[15px] leading-7 text-gray-700">{p}</p>
        ))}

        {sections.map((s) => (
          <section key={s.heading} className="mt-10">
            <h2 className="text-lg font-semibold text-gray-900">{s.heading}</h2>
            {s.paragraphs?.map((p, i) => (
              <p key={i} className="mt-3 text-[15px] leading-7 text-gray-700">{p}</p>
            ))}
            {s.items && (
              <ul className="mt-3 list-disc pl-5 space-y-2 text-[15px] leading-7 text-gray-700">
                {s.items.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}
      </main>

      <footer className="border-t border-gray-100 px-6 py-4 flex flex-wrap items-center justify-center gap-4 text-xs text-gray-400">
        <span>© {new Date().getFullYear()} Waldo</span>
        <Link to="/privacy" className="hover:text-[#E53935]">Privacy</Link>
        <Link to="/terms" className="hover:text-[#E53935]">Terms</Link>
      </footer>
    </div>
  );
}
