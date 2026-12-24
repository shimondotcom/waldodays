import { useState } from 'react';
import { CheckCircle, ChevronDown, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

export const CARD = 'bg-surface rounded-2xl border border-gray-200';

export function CardHeading({ icon: Icon, title, children }) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <Icon className="w-5 h-5 text-brand" />
        <h2 className="font-semibold text-ink">{title}</h2>
      </div>
      {children && <p className="mt-1.5 text-sm text-gray-500">{children}</p>}
    </div>
  );
}

/** A copy button that says "Copied" for two seconds. onCopy does the copying. */
export function CopyButton({ onCopy, label = t('Copy'), ...props }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button onClick={copy} {...props} className={cn('shrink-0 gap-1.5', props.className)}>
      {copied ? <><CheckCircle className="w-4 h-4" />{' '}{t('Copied')}</> : <><Copy className="w-4 h-4" /> {label}</>}
    </Button>
  );
}

/** The arrow on something that opens and closes. */
export function OpenArrow({ open }) {
  return <ChevronDown className={cn('w-4 h-4 shrink-0 text-gray-400 transition-transform', open && 'rotate-180')} />;
}
