import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Github, Lock, Mail, Plane, RefreshCw } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { t } from '@/lib/i18n';

// Pieces shared by the homepage and the feature pages.

export const SIGN_UP = '/login?mode=signup';
export const SIGN_IN = '/login';

const ICONS = { CalendarDays, Github, Lock, Mail, Plane, RefreshCw };

export function SectionTitle({ children }) {
  return <h2 className="font-display text-4xl md:text-5xl leading-[1.08] text-ink text-balance [&_em]:text-gray-500">{children}</h2>;
}

export function SignUpButton({ children = t('Share my city') }) {
  return (
    <Link
      to={SIGN_UP}
      className="group inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-brand hover:bg-brand-dark text-white font-medium shadow-[0_8px_24px_-8px_rgb(var(--brand)/0.6)] transition-colors"
    >
      {children}
      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
    </Link>
  );
}

export function FeatureCard({ feature }) {
  const Icon = ICONS[feature.icon];
  return (
    <Link
      to={feature.path}
      className="group flex flex-col rounded-3xl border border-gray-200 bg-surface p-7 hover:border-gray-300 transition-colors"
    >
      <Icon className="w-5 h-5 text-brand" />
      <h3 className="mt-5 text-xl font-semibold text-ink">{t(feature.name)}</h3>
      <p className="mt-2 flex-1 text-gray-600 leading-relaxed">{t(feature.summary)}</p>
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand">
        {t('See how it works')}
        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
      </span>
    </Link>
  );
}

export function FaqList({ items }) {
  return (
    <Accordion type="single" collapsible>
      {items.map(([q, a]) => (
        <AccordionItem key={q} value={q} className="border-gray-200">
          <AccordionTrigger className="text-start text-base md:text-lg font-medium py-5 hover:no-underline">{q}</AccordionTrigger>
          <AccordionContent className="text-base text-gray-600 leading-relaxed pb-6">{a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export function SignUpBand() {
  return (
    <section className="px-4 sm:px-6 pb-24">
      <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2rem] bg-[#E0243A] px-6 py-16 md:py-20 text-center text-white">
        <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" aria-hidden="true" />
        <div className="relative">
          <h2 className="font-display text-5xl md:text-6xl leading-[1.02]">{t('Where are you right now?')}</h2>
          <p className="mt-5 text-lg text-white/85">{t('Let your people know, without telling them more.')}</p>
          <Link
            to={SIGN_UP}
            className="inline-flex items-center gap-2 mt-9 h-12 px-8 rounded-full bg-white text-[#BF1A2E] font-semibold hover:bg-stone-100 transition-colors"
          >
            {t('Share my city')}{' '}<ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
