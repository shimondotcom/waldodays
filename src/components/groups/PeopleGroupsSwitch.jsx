import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { usePendingGroupRequests } from '@/lib/groups';

// "People | Groups" at the top of the Connections and Groups pages, which
// share the Connections tab.
export default function PeopleGroupsSwitch({ active, className }) {
  const { user } = useAuth();
  const pending = usePendingGroupRequests(user?.id);
  const items = [['people', 'People', '/Connections'], ['groups', 'Groups', '/Groups']];
  return (
    <div className={cn('mt-6 inline-flex rounded-full border border-gray-200 bg-surface p-1', className)} role="tablist">
      {items.map(([key, label, to]) => (
        <Link
          key={key}
          to={to}
          role="tab"
          aria-selected={active === key}
          className={cn(
            'inline-flex items-center gap-1.5 px-5 py-1.5 rounded-full text-sm font-medium transition-colors',
            active === key ? 'bg-ink text-paper' : 'text-gray-600 hover:text-ink',
          )}
        >
          {label}
          {key === 'groups' && pending > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[10px] font-semibold leading-[18px] text-center" aria-label={`${pending} to review`}>
              {pending > 99 ? '99+' : pending}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
