import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Send } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { t, tn } from '@/lib/i18n';

// Sends an update that already went out to people who haven't had it yet:
// people added since, people left out, or people whose email failed.
export default function SendToMoreDialog({ post, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState(() => new Set());

  useEffect(() => {
    if (open) setPicked(new Set());
  }, [open, post?.id]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['updateNewRecipients', post?.id],
    queryFn: async () => (await waldo.functions.invoke('addPhotoUpdateRecipients', { postId: post.id, action: 'list' })).data,
    enabled: open && !!post?.id,
    staleTime: 0,
  });
  const people = data?.people || [];

  const toggle = (id) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allPicked = people.length > 0 && picked.size === people.length;

  const send = useMutation({
    mutationFn: async () => (await waldo.functions.invoke('addPhotoUpdateRecipients', {
      postId: post.id,
      action: 'send',
      connectionIds: [...picked],
    })).data,
    onSuccess: (res) => {
      toast.success(tn(res.recipients, 'Sending to {n} more person', 'Sending to {n} more people'));
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['deliverySummaries'] });
      queryClient.invalidateQueries({ queryKey: ['deliveryReport'] });
      queryClient.invalidateQueries({ queryKey: ['updateNewRecipients'] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message || t('Couldn\'t send')),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('Send to more people')}</DialogTitle>
          <DialogDescription>
            {t('Everyone here hasn\'t got this update yet. People who already have it aren\'t listed.')}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : error ? (
          <p className="py-4 text-sm text-red-600">{error.message || t('Couldn\'t load your people.')}</p>
        ) : people.length === 0 ? (
          <p className="py-4 text-sm text-gray-500">
            {t('Everyone on your list already has this update. Add people on the Connections page, then come back here to send it to them.')}
          </p>
        ) : (
          <>
            <label className="flex items-center gap-3 py-1 cursor-pointer text-sm font-medium text-ink">
              <Checkbox
                checked={allPicked}
                onCheckedChange={() => setPicked(allPicked ? new Set() : new Set(people.map((p) => p.id)))}
              />
              {t('Select all ({n})', { n: people.length })}
            </label>
            <ul className="max-h-72 overflow-y-auto divide-y divide-gray-100 border-t border-gray-100">
              {people.map((p) => (
                <li key={p.id}>
                  <label className="flex items-center gap-3 py-2 cursor-pointer">
                    <Checkbox checked={picked.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                    <span className="min-w-0">
                      <span className="block text-sm text-ink truncate">
                        {p.name}
                        {p.retry && <span className="ms-2 text-xs text-amber-700">{t('Didn\'t go through last time')}</span>}
                      </span>
                      {p.name !== p.email && <span className="block text-xs text-gray-500 truncate">{p.email}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex justify-end pt-2">
              <Button
                onClick={() => send.mutate()}
                disabled={!picked.size || send.isPending}
                className="bg-brand hover:bg-brand-dark rounded-full px-6"
              >
                {send.isPending
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <><Send className="w-4 h-4 me-2" />{picked.size ? tn(picked.size, 'Send to {n} person', 'Send to {n} people') : t('Send')}</>}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
