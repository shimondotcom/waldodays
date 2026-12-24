import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import LanguageMenu from '@/components/LanguageMenu';
import Logo from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import { language, t } from '@/lib/i18n';

// Shared public layout for the Privacy Policy and Terms of Service pages.
// Content lives in src/content/legal.js. scripts/prerender-legal.mjs writes the same
// markup as static HTML at build time; keep the two in sync when changing this layout.
export default function LegalPage({ title, effectiveDate, intro, sections }) {
  useEffect(() => {
    document.title = `${title} – Waldo`;
  }, [title]);

  const P = 'text-[15px] leading-7 text-gray-700';
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-gray-200 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto h-16 flex items-center justify-between">
          <Link to="/" aria-label={t('Waldo home')}><Logo className="h-8" /></Link>
          <div className="flex items-center gap-2">
            <LanguageMenu />
            <Link to="/" className="text-sm font-medium text-gray-600 hover:text-ink">{t('Back to Waldo')}</Link>
          </div>
        </div>
      </header>

      {/* The legal texts are only in English. */}
      <main lang="en" dir="ltr" className="max-w-2xl mx-auto px-4 sm:px-6 py-14 md:py-20">
        {language().code !== 'en' && (
          <p lang={language().code} dir={language().rtl ? 'rtl' : 'ltr'} className="mb-8 rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-700">
            {t('This page is only available in English.')}
          </p>
        )}
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Legal</p>
        <h1 className="font-display text-5xl md:text-6xl leading-[1.05] mt-3 text-ink">{title}</h1>
        <p className="mt-3 text-sm text-gray-500">Effective {effectiveDate}</p>
        {intro.map((p, i) => (
          <p key={i} className={`mt-6 ${P}`}>{p}</p>
        ))}

        {sections.map((s) => (
          <section key={s.id} id={s.id} className="mt-12 scroll-mt-6">
            <h2 className="text-xl font-semibold text-ink">{s.heading}</h2>
            {s.paragraphs?.map((p, i) => (
              <p key={i} className={`mt-3 ${P}`}>{p}</p>
            ))}
            {s.items && (
              <ul className={`mt-3 list-disc ps-5 space-y-2 marker:text-brand ${P}`}>
                {s.items.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            )}
            {s.after?.map((p, i) => (
              <p key={i} className={`mt-3 ${P}`}>{p}</p>
            ))}
          </section>
        ))}
      </main>

      <SiteFooter />
    </div>
  );
}
