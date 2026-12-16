import { Link } from 'react-router-dom';
import { format, formatDistanceToNowStrict, isSameMonth, isSameYear, isThisYear, parseISO } from 'date-fns';
import { Loader2, MapPin, Trash2, UserPlus, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DeliveryBadge } from '@/components/delivery/DeliveryReport';
import PhotoGrid from '@/components/updates/PhotoGrid';
import { GroupChip } from '@/components/groups/GroupIcon';
import { cn } from '@/lib/utils';
import { CONTACT_EMAILS_ENABLED } from '../../../supabase/functions/_shared/plans.js';

// One item in Updates (and on a group's page): a photo update or a trip, from
// waldo_feed. Updates posted in groups carry the group(s) it was posted in, so
// you can tell at a glance which group a card came from.
function when(iso) {
  const date = parseISO(iso);
  if (Date.now() - date.getTime() < 7 * 24 * 3600e3) return `${formatDistanceToNowStrict(date)} ago`;
  return format(date, isThisYear(date) ? 'MMM d' : 'MMM d, yyyy');
}

// "Mar 3 – 10", "Mar 28 – Apr 2", "Dec 28, 2026 – Jan 4, 2027"
function tripDates(startIso, endIso) {
  const start = parseISO(startIso);
  const end = endIso ? parseISO(endIso) : start;
  const sameYear = isSameYear(start, end);
  const withYear = !sameYear || !isThisYear(start);
  if (startIso === (endIso || startIso)) return format(start, withYear ? 'MMM d, yyyy' : 'MMM d');
  if (sameYear && isSameMonth(start, end)) return `${format(start, 'MMM d')} – ${format(end, withYear ? 'd, yyyy' : 'd')}`;
  return `${format(start, withYear && !sameYear ? 'MMM d, yyyy' : 'MMM d')} – ${format(end, withYear ? 'MMM d, yyyy' : 'MMM d')}`;
}

function tripStatus(startIso, endIso) {
  const today = format(new Date(), 'yyyy-MM-dd');
  if (startIso > today) return ['Upcoming', 'bg-sky-50 text-sky-700'];
  if ((endIso || startIso) >= today) return ['There now', 'bg-emerald-50 text-emerald-700'];
  return null;
}

function TripPlace({ post }) {
  const place = [post.city, post.country].filter(Boolean).join(', ');
  const status = tripStatus(post.start_date, post.end_date);
  return (
    <div className="mx-4 mt-3 flex items-start gap-3 rounded-2xl bg-paper px-4 py-3">
      <MapPin className="w-5 h-5 text-brand mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink leading-snug">{place}</p>
        <p className="text-sm text-gray-600">{tripDates(post.start_date, post.end_date)}</p>
      </div>
      {status && <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', status[1])}>{status[0]}</span>}
    </div>
  );
}

export default function PostCard({ post, user, summary, insights, onReport, onSendMore, onRemoveFromGroup, onDelete, groupsLabel }) {
  const images = Array.isArray(post.images) ? post.images : [];
  const name = post.is_mine ? 'You' : post.sender_name || 'Someone';
  const avatar = post.is_mine ? user?.avatar : post.sender_avatar;
  const initial = ((post.is_mine ? user?.display_name || user?.full_name : post.sender_name) || '?').trim().charAt(0).toUpperCase();
  const groups = Array.isArray(post.groups) ? post.groups : [];
  const emailed = post.kind === 'post' && post.is_mine && (!post.audience || post.recipient_count > 0);

  return (
    <article className="rounded-3xl border border-gray-200 bg-surface overflow-hidden">
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar className="w-10 h-10">
          <AvatarImage src={avatar} alt="" />
          <AvatarFallback className="bg-ink text-paper text-sm font-semibold">{initial}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink truncate">{name}</p>
          <p className="text-xs text-gray-500">
            {post.kind === 'trip' ? (post.is_mine ? 'Your trip · ' : 'Shared a trip · ') : ''}
            {when(post.created_date)}
            {emailed && (post.audience ? ` · to ${post.recipient_count} ${post.recipient_count === 1 ? 'person' : 'people'}` : ' · to everyone')}
          </p>
        </div>
        {post.is_mine && (post.status === 'sending' && !summary?.total ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 shrink-0"><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending</span>
        ) : (
          <DeliveryBadge summary={summary} insights={insights} onClick={onReport} className="shrink-0" />
        ))}
      </header>

      {groups.length > 0 && (
        <div className="px-4 mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-gray-500">{groupsLabel || (post.is_mine ? 'Posted in' : 'In')}</span>
          {groups.map((g) => (
            <Link key={g.id} to={`/g/${g.slug}`} className="max-w-[14rem] hover:opacity-80">
              <GroupChip group={g} />
            </Link>
          ))}
        </div>
      )}

      {post.kind === 'trip' && <TripPlace post={post} />}

      {post.caption && <p className="px-4 mt-3 text-[15px] leading-relaxed text-ink whitespace-pre-line">{post.caption}</p>}

      <PhotoGrid images={images} />

      <footer className="px-4 pt-3 pb-4 flex items-center gap-4">
        {CONTACT_EMAILS_ENABLED && post.kind === 'post' && post.is_mine && post.status !== 'sending' && (
          <button
            type="button"
            onClick={onSendMore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-ink"
          >
            <UserPlus className="w-3.5 h-3.5" />{emailed ? 'Send to more people' : 'Email it to people'}
          </button>
        )}
        {onRemoveFromGroup && (
          <button
            type="button"
            onClick={onRemoveFromGroup}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-red-600"
          >
            <X className="w-3.5 h-3.5" />Remove from group
          </button>
        )}
        {onDelete && post.kind === 'post' && post.is_mine && post.status !== 'sending' && (
          <button
            type="button"
            onClick={onDelete}
            className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-red-600', !onRemoveFromGroup && 'ml-auto')}
          >
            <Trash2 className="w-3.5 h-3.5" />Delete
          </button>
        )}
      </footer>
    </article>
  );
}

