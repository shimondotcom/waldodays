import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

// "People | Groups" at the top of the Connections and Groups pages, which
// share the Connections tab.
export default function PeopleGroupsSwitch({ active, className }) {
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
            'px-5 py-1.5 rounded-full text-sm font-medium transition-colors',
            active === key ? 'bg-ink text-paper' : 'text-gray-600 hover:text-ink',
          )}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
