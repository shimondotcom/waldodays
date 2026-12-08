import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/api/waldoClient';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

// Deletes one of your own photo updates (waldo_delete_post, which marks it
// deleted rather than removing the row, so it still counts toward the daily
// limit). It leaves Updates, your groups and your people's feeds. Emails that already arrived can't be pulled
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
      toast.success('Update deleted');
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['deliverySummaries'] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message || "Couldn't delete the update"),
  });

  return (
    <AlertDialog open={open} onOpenChange={(next) => !remove.isPending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this update?</AlertDialogTitle>
          <AlertDialogDescription>
            It will be removed from Updates, your groups and your people&rsquo;s feeds. This can&rsquo;t be undone.
            {arrived > 0 && (
              <> {arrived === 1 ? 'The 1 person' : `The ${arrived} people`} it already reached by email will still have the email.</>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <Button
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {remove.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
