import { Share2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CARD, CardHeading, CopyButton } from './parts';

export default function ProfileLinkCard({ slug }) {
  const url = `${window.location.origin}/u/${slug}`;
  return (
    <section className={`${CARD} p-5 sm:p-6`}>
      <CardHeading icon={Share2} title="Your public profile link">
        It shows only where you are now, never your trips. Anyone with the link can ask for an email when you
        arrive somewhere new, and you approve each one.
      </CardHeading>
      <div className="mt-4 flex gap-2">
        <Input value={url} readOnly aria-label="Your public profile link" className="flex-1 min-w-0 text-sm text-gray-600 bg-gray-50" />
        <CopyButton variant="outline" className="h-auto" onCopy={() => navigator.clipboard.writeText(url)} />
      </div>
    </section>
  );
}
