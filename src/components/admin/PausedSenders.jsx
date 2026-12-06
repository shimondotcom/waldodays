import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';
import { PauseCircle } from 'lucide-react';
import { supabase } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';

// People whose sending was paused by the spam safeguard
// (supabase/functions/_shared/sendingHealth.ts). Shown only when there are any.
export default function PausedSenders({ users }) {
  const queryClient = useQueryClient();
  const paused = users.filter((u) => u.sending_paused_at);

  const resume = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.rpc('waldo_resume_sending', { target: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Sending resumed');
      queryClient.invalidateQueries({ queryKey: ['allUsers'] });
    },
    onError: (err) => toast.error(err.message || "Couldn't resume"),
  });

  if (!paused.length) return null;
  return (
    <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
      <h3 className="font-medium text-gray-900 flex items-center gap-2">
        <PauseCircle className="w-5 h-5 text-amber-600" /> Sending paused ({paused.length})
      </h3>
      <p className="mt-1 text-sm text-gray-600">
        Too many of their emails bounced or were marked as spam. Resume once their list is cleaned up.
      </p>
      <ul className="mt-4 divide-y divide-amber-200">
        {paused.map((u) => (
          <li key={u.id} className="py-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">{u.display_name || u.full_name || u.email} · {u.email}</p>
              <p className="text-xs text-gray-600">{u.sending_paused_reason}</p>
              <p className="text-xs text-gray-500">Paused {format(parseISO(u.sending_paused_at), 'MMM d, h:mm a')}</p>
            </div>
            <Button size="sm" variant="outline" disabled={resume.isPending} onClick={() => resume.mutate(u.id)}>
              Resume
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
