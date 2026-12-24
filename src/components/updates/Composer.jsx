import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ImagePlus, Loader2, Send, Users, X } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { CONTACT_EMAILS_ENABLED } from '../../../supabase/functions/_shared/plans.js';
import { t, tn } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

const MAX_PHOTOS = 10;
const MAX_CAPTION = 2000;
const MAX_EDGE = 1600;

// Email clients can't show HEIC and big originals are slow to load, so every
// photo is redrawn as a JPEG no larger than MAX_EDGE on its longest side.
async function toEmailJpeg(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(t('Couldn\'t read {name}. Try a JPEG or PNG.', { name: file.name })));
      el.src = url;
    });
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error(t('Couldn\'t prepare {name}.', { name: file.name }));
    return new File([blob], `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// "New update": photos, a few lines and who gets it, emailed to your people
// (everyone or people you pick). Opened from the + on the Updates page. The
// draft is kept if the dialog is closed, and cleared once sent.
export default function Composer({ open, onOpenChange }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInput = useRef(null);
  const [caption, setCaption] = useState('');
  const [photos, setPhotos] = useState([]); // { id, preview, url | null }
  const [emailTo, setEmailTo] = useState(CONTACT_EMAILS_ENABLED ? 'everyone' : 'none'); // everyone / choose / none
  const [picked, setPicked] = useState(() => new Set());

  const { data: connections = [] } = useQuery({
    queryKey: ['myConnections', user?.id],
    queryFn: () => waldo.entities.Connection.filter({ user_id: user.id }, 'first_name'),
    enabled: !!user?.id,
  });
  const reachable = useMemo(() => connections.filter((c) => c.connected_user_email), [connections]);

  const uploading = photos.some((p) => !p.url);

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []).slice(0, MAX_PHOTOS - photos.length);
    if (!files.length) return;
    const added = files.map((file) => ({ id: crypto.randomUUID(), preview: URL.createObjectURL(file), url: null, file }));
    setPhotos((prev) => [...prev, ...added]);
    await Promise.all(added.map(async (p) => {
      try {
        const jpeg = await toEmailJpeg(p.file);
        const { file_url } = await waldo.integrations.Core.UploadFile({ file: jpeg });
        setPhotos((prev) => prev.map((x) => (x.id === p.id ? { ...x, url: file_url } : x)));
      } catch (err) {
        toast.error(err.message || t('Upload failed'));
        setPhotos((prev) => prev.filter((x) => x.id !== p.id));
      }
    }));
  };

  const removePhoto = (id) => setPhotos((prev) => prev.filter((p) => p.id !== id));

  const recipientCount = emailTo === 'everyone' ? reachable.length : emailTo === 'choose' ? picked.size : 0;

  const send = useMutation({
    mutationFn: async () => (await waldo.functions.invoke('sendPhotoUpdate', {
      caption,
      images: photos.map((p) => p.url).filter(Boolean),
      connectionIds: emailTo === 'everyone' ? undefined : emailTo === 'choose' ? [...picked] : [],
    })).data,
    onSuccess: (res) => {
      toast.success(tn(res.recipients, 'Sending to {n} person', 'Sending to {n} people'));
      setCaption('');
      setPhotos([]);
      setEmailTo(CONTACT_EMAILS_ENABLED ? 'everyone' : 'none');
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['hasPosted'] });
      queryClient.invalidateQueries({ queryKey: ['deliverySummaries'] });
    },
    onError: (err) => toast.error(err.message || t('Couldn\'t send your update')),
  });

  const canSend = (caption.trim() || photos.length) && !uploading && recipientCount > 0
    && !send.isPending && !(user?.sending_paused_at && recipientCount > 0);

  const togglePerson = (id) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-3xl bg-surface p-5 sm:p-6 gap-5">
        <DialogHeader className="text-start">
          <DialogTitle className="font-display text-2xl font-normal text-ink">{t('New update')}</DialogTitle>
          <DialogDescription>{t('Photos and a few lines, emailed from you to the people you pick.')}</DialogDescription>
        </DialogHeader>

        {user?.sending_paused_at && (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {t('Sending is paused on your account. {sending_paused_reason}', { sending_paused_reason: user.sending_paused_reason })}
          </p>
        )}

        <Textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value.slice(0, MAX_CAPTION))}
          placeholder={t('What happened this week?')}
          className="min-h-[110px] text-base resize-y bg-paper"
        />

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
              <img src={p.preview} alt="" className={cn('w-full h-full object-cover', !p.url && 'opacity-50')} />
              {!p.url && <Loader2 className="absolute inset-0 m-auto w-5 h-5 animate-spin text-white" />}
              <button
                type="button"
                onClick={() => removePhoto(p.id)}
                className="absolute top-1 end-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
                aria-label={t('Remove photo')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="aspect-square rounded-xl border-2 border-dashed border-gray-300 text-gray-500 hover:border-brand hover:text-brand flex flex-col items-center justify-center gap-1 text-xs transition-colors"
            >
              <ImagePlus className="w-5 h-5" />
              {t('Add photos')}
            </button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
          />
        </div>

        {/* Audience (emails to connections can be switched off in plans.js) */}
        {CONTACT_EMAILS_ENABLED && (
        <div className="rounded-2xl border border-gray-200 bg-paper p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <Users className="w-4 h-4 text-brand" />{' '}{t('Email it to')}
          </div>
          {reachable.length === 0 ? (
            <p className="mt-2 text-sm text-gray-600">
              {tx('You haven\'t added anyone yet. <0>Add your people</0> and they\'ll get your updates by email.', null, [<Link to="/Connections" onClick={() => onOpenChange(false)} className="text-brand font-medium hover:underline" />])}
            </p>
          ) : (
            <>
              <div className="mt-3 flex gap-2">
                {[['everyone', t('Everyone ({reachable})', { reachable: reachable.length })], ['choose', t('Choose people')]].map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setEmailTo(value)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-sm border transition-colors',
                      emailTo === value ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {emailTo === 'choose' && (
                <ul className="mt-3 max-h-56 overflow-y-auto divide-y divide-gray-100">
                  {reachable.map((c) => {
                    const name = [c.first_name, c.last_name].filter(Boolean).join(' ') || c.connected_user_name || c.connected_user_email;
                    return (
                      <li key={c.id}>
                        <label className="flex items-center gap-3 py-2 cursor-pointer">
                          <Checkbox checked={picked.has(c.id)} onCheckedChange={() => togglePerson(c.id)} />
                          <span className="min-w-0">
                            <span className="block text-sm text-ink truncate">{name}</span>
                            {name !== c.connected_user_email && <span className="block text-xs text-gray-500 truncate">{c.connected_user_email}</span>}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
        )}

        {!CONTACT_EMAILS_ENABLED && (
          <p className="rounded-2xl border border-gray-200 bg-paper p-4 text-sm text-gray-600">
            {t('Waldo doesn’t email updates to your people anymore.')}
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-gray-500">
            {uploading ? t('Uploading photos…') : recipientCount > 0 ? tn(recipientCount, 'Emails {n} person, from you.', 'Emails {n} people, from you.') : ' '}
          </p>
          <Button onClick={() => send.mutate()} disabled={!canSend} className="bg-brand hover:bg-brand-dark rounded-full px-6 shrink-0">
            {send.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4 me-2" />{t('Send')}</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
