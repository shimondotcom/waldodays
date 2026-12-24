import { Check, Globe } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/AuthContext';
import { language, LANGUAGES, saveLanguage, t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** The 🌐 button that changes the language. `showName` adds the current language next to it. */
export default function LanguageMenu({ showName = false, align = 'end', className }) {
  const { user } = useAuth();
  const current = language();

  const pick = async (code) => {
    if (code === current.code) return;
    saveLanguage(code);
    if (user && 'language' in user) await waldo.auth.saveLanguage(code).catch(() => {});
    window.location.reload();
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`${t('Language')}: ${current.native}`}
        className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full p-2 text-sm font-medium text-gray-600 hover:text-ink data-[state=open]:text-ink transition-colors', className)}
      >
        <Globe className="w-[18px] h-[18px]" aria-hidden="true" />
        {showName && current.native}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="z-[10000] min-w-44 rounded-2xl border-gray-200 bg-surface p-1.5">
        {LANGUAGES.map((l) => (
          <DropdownMenuItem key={l.code} lang={l.code} onSelect={() => pick(l.code)} className="cursor-pointer justify-between gap-6 rounded-xl px-3 py-2 text-ink focus:bg-gray-100">
            <span dir="auto">{l.native}</span>
            {l === current && <Check className="w-4 h-4 text-brand" aria-hidden="true" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
