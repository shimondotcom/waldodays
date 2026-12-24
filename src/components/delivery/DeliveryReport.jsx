import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, Check, CheckCheck, Eye, Inbox, Loader2, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { t, timeAgo, tn } from '@/lib/i18n';

const STATES = {
  seen: { label: t('Seen'), icon: Eye, className: 'bg-green-50 text-green-700 border-green-200' },
  delivered: { label: t('Delivered'), icon: CheckCheck, className: 'bg-gray-50 text-gray-700 border-gray-200' },
  sending: { label: t('Sent'), icon: Check, className: 'bg-gray-50 text-gray-600 border-gray-200' },
  digest: { label: t('In their digest'), icon: Inbox, className: 'bg-gray-50 text-gray-600 border-gray-200' },
  bounced: { label: t('Bounced'), icon: AlertTriangle, className: 'bg-amber-50 text-amber-800 border-amber-200' },
  complained: { label: t('Marked as spam'), icon: AlertTriangle, className: 'bg-amber-50 text-amber-800 border-amber-200' },
  failed: { label: t('Couldn\'t send'), icon: AlertTriangle, className: 'bg-amber-50 text-amber-800 border-amber-200' },
  skipped: { label: t('Not sent'), icon: AlertTriangle, className: 'bg-amber-50 text-amber-800 border-amber-200' },
};

const ago = (iso) => (iso ? timeAgo(iso) : null);

/**
 * Compact delivery status for one trip in the trips table. Renders nothing
 * until the update has gone out.
 */
export function DeliveryBadge({ summary, insights, onClick, className }) {
  if (!summary || !summary.total) return null;
  let content;
  if (summary.problems > 0) {
    content = (
      <>
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
        {t('{problems} didn\'t arrive', { problems: summary.problems })}
      </>
    );
  } else if (insights) {
    content = (
      <>
        <CheckCheck className="w-3.5 h-3.5 text-brand" />
        {t('{delivered}/{total} delivered', { delivered: summary.delivered, total: summary.total - summary.digest })}
        {summary.seen > 0 && <span className="text-gray-400">{t('· {seen} seen', { seen: summary.seen })}</span>}
      </>
    );
  } else {
    content = (
      <>
        <Send className="w-3.5 h-3.5 text-brand" />
        {t('Sent to {sent}', { sent: summary.sent })}
      </>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors',
        summary.problems > 0
          ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
          : 'border-gray-200 bg-surface text-gray-700 hover:bg-gray-50',
        className,
      )}
      title={t('See who got this update')}
    >
      {content}
    </button>
  );
}

function Stat({ value, label }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-surface px-3 py-2.5 text-center">
      <p className="font-display text-2xl leading-none text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-gray-500">{label}</p>
    </div>
  );
}

function PersonRow({ person }) {
  const state = STATES[person.state] || STATES.sending;
  const Icon = state.icon;
  const when = person.state === 'seen' ? ago(person.opened_at)
    : person.state === 'delivered' ? ago(person.delivered_at)
    : person.state === 'sending' ? ago(person.sent_at) : null;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="w-8 h-8 shrink-0 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold flex items-center justify-center">
        {(person.name || person.email || '?').charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink truncate">{person.name || person.email}</p>
        {(person.name || person.nudged_at) && (
          <p className="text-xs text-gray-500 truncate">
            {person.name ? person.email : null}
            {person.nudged_at && <span>{<>{person.name ? ' · ' : ''}{t('nudged')}</>}</span>}
          </p>
        )}
        {person.error && (
          <p className={cn('text-xs leading-snug break-words', person.resolved ? 'text-gray-400' : 'text-amber-700')}>{person.error}</p>
        )}
        {person.resolved && (
          <p className="text-xs text-gray-500">
            {person.resolved === 'removed' ? t('Removed from your list since.') : t('Email address changed since.')}
          </p>
        )}
      </div>
      <div className="text-end shrink-0">
        <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium', person.resolved ? 'bg-gray-50 text-gray-500 border-gray-200' : state.className)}>
          <Icon className="w-3 h-3" />{state.label}
        </span>
        {when && <p className="mt-0.5 text-[10px] text-gray-400">{when}</p>}
      </div>
    </li>
  );
}

/**
 * Who got one update. Pass `trip` (a location_events row) or `post` (a posts
 * row, i.e. a photo update).
 */
export function DeliveryReportDialog({ trip, post, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const id = post?.id || trip?.id;
  const ref = post ? { postId: post.id } : { locationEventId: trip?.id };
  const { data, isLoading, error } = useQuery({
    queryKey: ['deliveryReport', id],
    queryFn: async () => (await waldo.functions.invoke('getDeliveryReport', ref)).data,
    enabled: open && !!id,
    staleTime: 15_000,
  });

  const nudge = useMutation({
    mutationFn: async () => (await waldo.functions.invoke('nudgeUnread', ref)).data,
    onSuccess: (res) => {
      toast.success(tn(res.sent, 'Nudged {n} person', 'Nudged {n} people'));
      queryClient.invalidateQueries({ queryKey: ['deliveryReport', id] });
      queryClient.invalidateQueries({ queryKey: ['deliverySummaries'] });
    },
    onError: (err) => toast.error(err.message || t('Couldn\'t send the nudge')),
  });

  const summary = data?.summary;
  const problems = (data?.recipients || []).filter((p) => ['bounced', 'complained', 'failed', 'skipped'].includes(p.state) && !p.resolved);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>{post ? t('Your photo update') : t('Your {city} update', { city: trip?.city })}</DialogTitle>
          <DialogDescription>{t('Who it went to, and whether it arrived.')}</DialogDescription>
        </DialogHeader>

        {isLoading && <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>}
        {error && <p className="text-sm text-red-600">{error.message}</p>}

        {summary && data.insights && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2">
              <Stat value={summary.total - summary.digest} label={t('emailed')} />
              <Stat value={summary.delivered} label={t('delivered')} />
              <Stat value={summary.seen} label={t('seen')} />
            </div>
            {summary.digest > 0 && (
              <p className="text-xs text-gray-500">{tn(summary.digest, '{n} more gets it in their daily or weekly digest.', '{n} more get it in their daily or weekly digest.')}</p>
            )}

            {data.nudge && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 flex items-center gap-3">
                <BellRing className="w-4 h-4 text-brand shrink-0" />
                <p className="text-xs text-gray-600 flex-1">
                  {data.nudge.allowed
                    ? tn(data.nudge.count, '{n} hasn\'t opened it yet. Send them a one-time "in case you missed it".', '{n} haven\'t opened it yet. Send them a one-time "in case you missed it".')
                    : ({
                        already_nudged: t('You\'ve nudged people about this update.'),
                        too_soon: t('You can nudge people who missed it 12 hours after it goes out.'),
                        too_old: t('Nudges are available for two weeks after an update.'),
                        everyone_seen: t('Everyone has opened it.'),
                        not_sent: t('This update hasn\'t gone out yet.'),
                      })[data.nudge.reason]}
                </p>
                {data.nudge.allowed && (
                  <Button size="sm" onClick={() => nudge.mutate()} disabled={nudge.isPending} className="bg-brand hover:bg-brand-dark shrink-0">
                    {nudge.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t('Nudge')}
                  </Button>
                )}
              </div>
            )}

            <ul className="divide-y divide-gray-100">
              {data.recipients.map((p) => <PersonRow key={p.connection_id || p.email} person={p} />)}
            </ul>
            <p className="text-[11px] text-gray-400 leading-relaxed">
              {t('"Seen" is approximate. Some mail apps open emails automatically and others block the signal, so someone can read it without showing as seen, or show as seen without reading it.')}
            </p>
          </div>
        )}

        {summary && !data.insights && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2">
              <Stat value={summary.sent} label={t('emailed')} />
              <Stat value={summary.problems} label={t('didn\'t arrive')} />
            </div>
            {summary.digest > 0 && (
              <p className="text-xs text-gray-500">{tn(summary.digest, '{n} more gets it in their daily or weekly digest.', '{n} more get it in their daily or weekly digest.')}</p>
            )}
            {problems.length > 0 ? (
              <div>
                <p className="text-sm font-medium text-ink">{t('Didn\'t reach them')}</p>
                <p className="text-xs text-gray-500 mt-0.5">{t('Check these addresses on your Connections page.')}</p>
                <ul className="divide-y divide-gray-100 mt-1">
                  {problems.map((p) => <PersonRow key={p.email} person={p} />)}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-gray-600 flex items-center gap-2">
                <Check className="w-4 h-4 text-green-600" />{' '}{t('No delivery problems.')}
              </p>
            )}
            <div className="rounded-2xl border border-brand/20 bg-brand/[0.04] p-4">
              <p className="text-sm font-semibold text-ink flex items-center gap-2"><Sparkles className="w-4 h-4 text-brand" />{t('See exactly who got it')}</p>
              <p className="mt-1 text-xs text-gray-600 leading-relaxed">
                {t('Waldo Plus shows who it was delivered to and who\'s seen it, and lets you nudge anyone who missed it.')}
              </p>
              <Link to="/pricing" className="mt-3 inline-flex text-xs font-semibold text-brand hover:underline">{t('See Waldo Plus →')}</Link>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
