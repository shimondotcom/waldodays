import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

/** A card in place of a Plus feature, linking to the pricing page. */
export default function PlusUpsell({ title, children, className }) {
  return (
    <div className={cn('rounded-3xl border border-gray-200 bg-surface p-8 text-center', className)}>
      <span className="inline-flex w-10 h-10 items-center justify-center rounded-full bg-brand/10">
        <Sparkles className="w-5 h-5 text-brand" />
      </span>
      <p className="mt-4 font-display text-3xl text-ink">{title}</p>
      <p className="mt-2 text-sm text-gray-600 max-w-sm mx-auto leading-relaxed">{children}</p>
      <Link
        to="/pricing"
        className="mt-6 inline-flex items-center justify-center h-10 px-6 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-medium transition-colors"
      >
        {t('See Waldo Plus')}
      </Link>
    </div>
  );
}
