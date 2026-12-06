import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { ImagePlus, Loader2, Send, UserPlus, Users, X } from 'lucide-react';
import { supabase, waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { DeliveryBadge, DeliveryReportDialog } from '@/components/delivery/DeliveryReport';
import SendToMoreDialog from '@/components/delivery/SendToMoreDialog';
import GetStarted from '@/components/updates/GetStarted';
import { cn } from '@/lib/utils';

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
      el.onerror = () => reject(new Error(`Couldn't read ${file.name}. Try a JPEG or PNG.`));
      el.src = url;
    });
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error(`Couldn't prepare ${file.name}.`);
    return new File([blob], `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Updates() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInput = useRef(null);
  const [caption, setCaption] = useState('');
  const [photos, setPhotos] = useState([]); // { id, preview, url | null, error? }
  const [everyone, setEveryone] = useState(true);
  const [picked, setPicked] = useState(() => new Set());
  const [reportPost, setReportPost] = useState(null);
  const [morePost, setMorePost] = useState(null);

  const { data: connections = [] } = useQuery({
    queryKey: ['myConnections', user?.id],
    queryFn: () => waldo.entities.Connection.filter({ user_id: user.id }, 'first_name'),
    enabled: !!user?.id,
  });
  const reachable = useMemo(() => connections.filter((c) => c.connected_user_email), [connections]);

  const { data: posts = [], isLoading: postsLoading } = useQuery({
    queryKey: ['myPosts', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('posts').select('*').order('created_date', { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
    refetchInterval: (query) => (query.state.data?.some((p) => p.status === 'sending') ? 4000 : false),
  });

  const { data: delivery } = useQuery({
    queryKey: ['deliverySummaries'],
    queryFn: async () => (await waldo.functions.invoke('getDeliveryReport', {})).data,
    enabled: !!user?.id,
    staleTime: 15_000,
    refetchInterval: posts.some((p) => p.status === 'sending') ? 4000 : false,
  });

  const uploading = photos.some((p) => !p.url && !p.error);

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
        toast.error(err.message || 'Upload failed');
        setPhotos((prev) => prev.filter((x) => x.id !== p.id));
      }
    }));
  };

  const removePhoto = (id) => setPhotos((prev) => prev.filter((p) => p.id !== id));

  const recipientCount = everyone ? reachable.length : picked.size;

  const send = useMutation({
    mutationFn: async () => (await waldo.functions.invoke('sendPhotoUpdate', {
      caption,
      images: photos.map((p) => p.url).filter(Boolean),
      connectionIds: everyone ? undefined : [...picked],
    })).data,
    onSuccess: (res) => {
      toast.success(`Sending to ${res.recipients} ${res.recipients === 1 ? 'person' : 'people'}`);
      setCaption('');
      setPhotos([]);
      queryClient.invalidateQueries({ queryKey: ['myPosts'] });
      queryClient.invalidateQueries({ queryKey: ['hasPosted'] });
      queryClient.invalidateQueries({ queryKey: ['deliverySummaries'] });
    },
    onError: (err) => toast.error(err.message || "Couldn't send your update"),
  });

  const canSend = (caption.trim() || photos.length) && !uploading && recipientCount > 0 && !send.isPending && !user?.sending_paused_at;

  const togglePerson = (id) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-4xl text-ink">Share your week</h1>
        <p className="mt-2 text-gray-600">
          Photos and a few lines, emailed from you to the people you pick. No feed and no algorithm, and you can see it reached them.
        </p>
      </div>

      {user?.sending_paused_at && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Sending is paused on your account</p>
          <p className="mt-1">
            {user.sending_paused_reason} Check the addresses on your <Link to="/Connections" className="underline">Connections</Link> page
            and remove anyone who wouldn&rsquo;t expect to hear from you, then reply to the email we sent you and we&rsquo;ll turn it back on.
          </p>
        </div>
      )}

      {!postsLoading && posts.length === 0 && <GetStarted peopleCount={reachable.length} />}

      {/* Composer */}
      <div className="rounded-3xl border border-gray-200 bg-surface p-5 sm:p-6 space-y-5">
        <Textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value.slice(0, MAX_CAPTION))}
          placeholder="What happened this week?"
          className="min-h-[110px] text-base resize-y bg-paper"
        />

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
              <img src={p.preview} alt="" className={cn('w-full h-full object-cover', !p.url && 'opacity-50')} />
              {!p.url && <Loader2 className="absolute inset-0 m-auto w-5 h-5 animate-spin text-white" />}
              <button
                type="button"
                onClick={() => removePhoto(p.id)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
                aria-label="Remove photo"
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
              Add photos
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

        {/* Audience */}
        <div className="rounded-2xl border border-gray-200 bg-paper p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <Users className="w-4 h-4 text-brand" /> Who gets it
          </div>
          {reachable.length === 0 ? (
            <p className="mt-2 text-sm text-gray-600">
              You haven't added anyone yet. <Link to="/Connections" className="text-brand font-medium hover:underline">Add your people</Link> and they'll get your updates by email.
            </p>
          ) : (
            <>
              <div className="mt-3 flex gap-2">
                {[[true, `Everyone (${reachable.length})`], [false, 'Choose people']].map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setEveryone(value)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-sm border transition-colors',
                      everyone === value ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!everyone && (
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

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-gray-500">
            {uploading ? 'Uploading photos…' : recipientCount > 0 ? `Emails ${recipientCount} ${recipientCount === 1 ? 'person' : 'people'}, from you. Replies come to your inbox.` : ' '}
          </p>
          <Button onClick={() => send.mutate()} disabled={!canSend} className="bg-brand hover:bg-brand-dark rounded-full px-6 shrink-0">
            {send.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4 mr-2" />Send</>}
          </Button>
        </div>
      </div>

      {/* Sent updates */}
      <div>
        <h2 className="font-display text-2xl text-ink">Sent</h2>
        {postsLoading ? (
          <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : posts.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">Your updates will show up here, with who got them.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {posts.map((post) => {
              const images = Array.isArray(post.images) ? post.images : [];
              const summary = delivery?.summaries?.[post.id];
              return (
                <li key={post.id} className="rounded-2xl border border-gray-200 bg-surface p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs text-gray-500">
                      {format(parseISO(post.created_date), 'EEE, MMM d · h:mm a')}
                      {post.audience ? ` · ${post.recipient_count} ${post.recipient_count === 1 ? 'person' : 'people'}` : ' · Everyone'}
                    </p>
                    {post.status === 'sending' && !summary?.total ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-gray-500"><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending</span>
                    ) : (
                      <DeliveryBadge summary={summary} insights={!!delivery?.insights} onClick={() => setReportPost(post)} />
                    )}
                  </div>
                  {post.caption && <p className="mt-2 text-sm text-ink whitespace-pre-line line-clamp-4">{post.caption}</p>}
                  {images.length > 0 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto">
                      {images.map((src) => (
                        <img key={src} src={src} alt="" loading="lazy" className="w-20 h-20 rounded-lg object-cover shrink-0 bg-gray-100" />
                      ))}
                    </div>
                  )}
                  {post.status !== 'sending' && (
                    <button
                      type="button"
                      onClick={() => setMorePost(post)}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-ink"
                    >
                      <UserPlus className="w-3.5 h-3.5" />Send to more people
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <DeliveryReportDialog post={reportPost} open={!!reportPost} onOpenChange={(open) => !open && setReportPost(null)} />
      <SendToMoreDialog post={morePost} open={!!morePost} onOpenChange={(open) => !open && setMorePost(null)} />
    </div>
  );
}
