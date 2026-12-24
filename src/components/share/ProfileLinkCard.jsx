import { Link } from 'react-router-dom';
import { ArrowRight, Share2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CARD, CardHeading, CopyButton } from './parts';
import { t } from '@/lib/i18n';

export default function ProfileLinkCard({ slug, showsTravel }) {
  const url = `${window.location.origin}/u/${slug}`;
  return (
    <section className={`${CARD} p-5 sm:p-6`}>
      <CardHeading icon={Share2} title={t('Your public profile link')}>
        {showsTravel
          ? t('It shows where you are now and the countries and US states you’ve been to, never your trips or dates.')
          : t('It shows where you are now, never your trips or dates.')}{' '}
        {t('Anyone with the link can ask for an email when you arrive somewhere new, and you approve each one.')}
      </CardHeading>
      <div className="mt-4 flex gap-2">
        <Input value={url} readOnly aria-label={t('Your public profile link')} className="flex-1 min-w-0 text-sm text-gray-600 bg-gray-50" />
        <CopyButton variant="outline" className="h-auto" onCopy={() => navigator.clipboard.writeText(url)} />
      </div>
      <Link to={`/u/${slug}`} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand hover:text-brand-dark">
        {showsTravel ? t('See your travel stamps, or change what shows') : t('Add stamps for the countries and states you’ve been to')}
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
