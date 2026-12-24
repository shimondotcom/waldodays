import { format, isSameYear, isThisYear, parseISO } from 'date-fns';
import { Loader2, MapPin, Trash2, UserPlus } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DeliveryBadge } from '@/components/delivery/DeliveryReport';
import PhotoGrid from '@/components/updates/PhotoGrid';
import { cn } from '@/lib/utils';
import { CONTACT_EMAILS_ENABLED } from '../../../supabase/functions/_shared/plans.js';
import { formatDate, formatDateRange, placeCountry, t, timeAgo, tn } from '@/lib/i18n';

// One item in Updates: a photo update or a trip, from waldo_feed.
function when(iso) {
  const date = parseISO(iso);
  if (Date.now() - date.getTime() < 7 * 24 * 3600e3) return timeAgo(date);
  return formatDate(date, isThisYear(date) ? 'day' : 'date');
}

// "Mar 3 – 10", "Mar 28 – Apr 2", "Dec 28, 2026 – Jan 4, 2027"
function tripDates(startIso, endIso) {
  const start = parseISO(startIso);
  const end = endIso ? parseISO(endIso) : start;
  const sameYear = isSameYear(start, end);
  const withYear = !sameYear || !isThisYear(start);
  return formatDateRange(start, end, withYear ? 'date' : 'day');
}

function tripStatus(startIso, endIso) {
  const today = format(new Date(), 'yyyy-MM-dd');
  if (startIso > today) return [t('Upcoming'), 'bg-sky-50 text-sky-700'];
  if ((endIso || startIso) >= today) return [t('There now'), 'bg-emerald-50 text-emerald-700'];
  return null;
}

function TripPlace({ post }) {
  const place = [post.city, placeCountry(post)].filter(Boolean).join(', ');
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

export default function PostCard({ post, user, summary, insights, onReport, onSendMore, onDelete }) {
  const images = Array.isArray(post.images) ? post.images : [];
  const name = post.is_mine ? t('You') : post.sender_name || t('Someone');
  const avatar = post.is_mine ? user?.avatar : post.sender_avatar;
  const initial = ((post.is_mine ? user?.display_name || user?.full_name : post.sender_name) || '?').trim().charAt(0).toUpperCase();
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
            {post.kind === 'trip' ? `${post.is_mine ? t('Your trip') : t('Shared a trip')} · ` : ''}
            {when(post.created_date)}
            {emailed && ` · ${post.audience ? tn(post.recipient_count, 'to {n} person', 'to {n} people') : t('to everyone')}`}
          </p>
        </div>
        {post.is_mine && (post.status === 'sending' && !summary?.total ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 shrink-0"><Loader2 className="w-3.5 h-3.5 animate-spin" />{t('Sending')}</span>
        ) : (
          <DeliveryBadge summary={summary} insights={insights} onClick={onReport} className="shrink-0" />
        ))}
      </header>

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
            <UserPlus className="w-3.5 h-3.5" />{emailed ? t('Send to more people') : t('Email it to people')}
          </button>
        )}
        {onDelete && post.kind === 'post' && post.is_mine && post.status !== 'sending' && (
          <button
            type="button"
            onClick={onDelete}
            className="ms-auto inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-red-600"
          >
            <Trash2 className="w-3.5 h-3.5" />{t('Delete')}
          </button>
        )}
      </footer>
    </article>
  );
}

