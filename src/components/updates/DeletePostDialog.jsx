import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/api/waldoClient';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { t, tn } from '@/lib/i18n';

// Deletes one of your own photo updates (waldo_delete_post, which marks it
// deleted rather than removing the row, so it still counts toward the daily
// limit). It leaves Updates and your people's feeds. Emails that already arrived can't be pulled
// back, so the dialog says so when any did.
export default function DeletePostDialog({ post, summary, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const arrived = summary?.delivered || 0;

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('waldo_delete_post', { p_post_id: post.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t('Update deleted'));
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['deliverySummaries'] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message || t('Couldn\'t delete the update')),
  });

  return (
    <AlertDialog open={open} onOpenChange={(next) => !remove.isPending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('Delete this update?')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('It will be removed from Updates and your people’s feeds. This can’t be undone.')}
            {arrived > 0 && <> {tn(arrived, 'The {n} person it already reached by email will still have the email.', 'The {n} people it already reached by email will still have the email.')}</>}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>{t('Cancel')}</AlertDialogCancel>
          <Button
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {remove.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t('Delete')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
