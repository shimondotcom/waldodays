import { cn } from '@/lib/utils';

// Same colour for the same group everywhere, when it has no icon yet.
const COLORS = ['#0891B2', '#7C3AED', '#DB2777', '#059669', '#D97706', '#2563EB', '#DC2626', '#4F46E5'];
export function groupColor(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

// A group's icon (set by its admins), or its initial on a colour.
export default function GroupIcon({ group, className, rounded = 'rounded-xl' }) {
  const name = group?.name || '?';
  if (group?.icon) {
    return <img src={group.icon} alt="" className={cn('object-cover shrink-0 bg-gray-100', rounded, className)} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cn('shrink-0 inline-flex items-center justify-center font-semibold text-white', rounded, className)}
      style={{ background: groupColor(group?.id || name) }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

// "in [icon] UVA" on an update card.
export function GroupChip({ group, className }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full bg-cyan-50 text-cyan-800 pl-1 pr-2.5 py-0.5 text-xs font-medium max-w-full', className)}>
      <GroupIcon group={group} className="w-4 h-4 text-[9px]" rounded="rounded-full" />
      <span className="truncate">{group.name}</span>
    </span>
  );
}
