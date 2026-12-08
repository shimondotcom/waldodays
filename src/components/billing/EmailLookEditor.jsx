import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Palette, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/lib/AuthContext';
import { renderLayout } from '../../../supabase/functions/_shared/emailLayout.js';
import { photoUpdateEmail } from '../../../supabase/functions/_shared/emailTemplates.js';
import { normalizeStyle } from '../../../supabase/functions/_shared/brandStyle.js';

// NOT SHOWN YET (parked until more members ask for it): Waldo sets each member's
// look by hand for now (custom_domains.brand_style). To switch it on, render
// <EmailLookEditor status={status} onSaved={setStatus} /> in CustomDomainCard.
//
// Waldo Pro: how emails from your own domain look. "Match my site" reads your
// website (customDomain 'match'); everything can be adjusted and is previewed
// with the same code that renders the real email.

const call = async (action, body = {}) => {
  const { data } = await waldo.functions.invoke('customDomain', { action, ...body });
  return data;
};
const errorText = (err) => err?.response?.data?.error || err?.message || 'Something went wrong';

const FONT_CHOICES = [
  ['sans', 'Clean (sans-serif)'],
  ['serif', 'Classic (serif)'],
  ['mono', 'Typewriter (monospace)'],
];

function ColorField({ id, label, value, placeholder, onChange }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-gray-600">{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-gray-200 bg-white p-0.5"
        />
        <Input id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.trim())} className="font-mono text-xs" spellCheck={false} />
      </div>
    </div>
  );
}

function FontField({ id, label, value, onChange, allowDefault }) {
  const custom = value && !FONT_CHOICES.some(([v]) => v === value);
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-gray-600">{label}</Label>
      <select
        id={id}
        value={custom ? '__custom' : value || ''}
        onChange={(e) => onChange(e.target.value === '__custom' ? (custom ? value : 'Inter') : e.target.value)}
        className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-sm"
      >
        {allowDefault && <option value="">Same as text</option>}
        {FONT_CHOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        <option value="__custom">{custom ? `${value} (from your site)` : 'A specific font…'}</option>
      </select>
      {custom && (
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Font name, e.g. Inter" className="text-xs" />
      )}
    </div>
  );
}

export default function EmailLookEditor({ status, onSaved }) {
  const { user } = useAuth();
  const [style, setStyle] = useState(() => status.brand_style || {});
  const [siteUrl, setSiteUrl] = useState('');
  const saved = JSON.stringify(normalizeStyle(status.brand_style || {}));
  const dirty = JSON.stringify(normalizeStyle(style)) !== saved;
  const apex = status.domain.split('.').slice(-2).join('.');

  useEffect(() => { setStyle(status.brand_style || {}); }, [saved]);

  const set = (key) => (value) => setStyle((s) => ({ ...s, [key]: value || undefined }));

  const match = useMutation({
    mutationFn: () => call('match', { siteUrl: siteUrl.trim() ? (/^https?:\/\//.test(siteUrl.trim()) ? siteUrl.trim() : `https://${siteUrl.trim()}`) : undefined }),
    onSuccess: (data) => {
      onSaved(data);
      setStyle(data.brand_style || {});
      toast.success(`Matched ${String(data.brand_style?.site_url || apex).replace(/^https?:\/\//, '').replace(/\/$/, '')}. Adjust anything below.`);
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const save = useMutation({
    mutationFn: (next) => call('style', { style: next }),
    onSuccess: (data) => { onSaved(data); toast.success('Saved. Your next emails use this look.'); },
    onError: (err) => toast.error(errorText(err)),
  });

  const name = user?.display_name || user?.full_name || 'You';
  const preview = useMemo(() => {
    const email = photoUpdateEmail({
      userName: name,
      recipientName: 'Alex',
      caption: 'Back from a week by the sea. Here are a few favourites, and I would love to hear what you have been up to.',
      images: [],
      replyTo: 'you@example.com',
      profileUrl: `https://${status.domain}/`,
      branded: true,
    });
    return renderLayout(email.html, {
      siteUrl: 'https://waldo.community',
      preheader: email.preheader,
      unsubscribeUrl: `https://${status.domain}/Unsubscribe`,
      reason: `You're getting this because ${name.replace(/[<>&]/g, '')} shares updates with you.`,
      brand: { name, url: `https://${status.domain}/`, style: normalizeStyle(style) },
    });
  }, [style, name, status.domain]);

  return (
    <div className="rounded-2xl border border-gray-200 p-4 space-y-4">
      <div>
        <div className="flex items-center gap-2 text-sm font-medium text-ink"><Palette className="w-4 h-4 text-gray-400" /> How your emails look</div>
        <p className="mt-1 text-xs text-gray-500 leading-relaxed">
          Make your updates look like your own site. The only sign of Waldo is a small &ldquo;Powered by Waldo&rdquo; at the very bottom.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[12rem] flex-1 space-y-1">
          <Label htmlFor="look-site" className="text-xs text-gray-600">Your website</Label>
          <Input id="look-site" placeholder={apex} value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} autoCapitalize="none" spellCheck={false} />
        </div>
        <Button type="button" variant="outline" onClick={() => match.mutate()} disabled={match.isPending}>
          {match.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Wand2 className="w-4 h-4 mr-1.5" /> Match my site</>}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <ColorField id="look-bg" label="Background" value={style.background || ''} placeholder="#f7f4ef" onChange={set('background')} />
        <ColorField id="look-text" label="Text" value={style.text || ''} placeholder="#1c1917" onChange={set('text')} />
        <ColorField id="look-accent" label="Links and buttons" value={style.accent || ''} placeholder="#e0243a" onChange={set('accent')} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FontField id="look-font" label="Text font" value={style.font || 'sans'} onChange={set('font')} />
        <FontField id="look-heading" label="Heading font" value={style.heading_font || ''} onChange={set('heading_font')} allowDefault />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="look-logo" className="text-xs text-gray-600">Logo image (optional)</Label>
          <Input id="look-logo" placeholder="https://… .png or .jpg" value={style.logo_url || ''} onChange={(e) => set('logo_url')(e.target.value.trim())} spellCheck={false} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="look-name" className="text-xs text-gray-600">Name at the top</Label>
          <Input id="look-name" placeholder={name} value={style.site_name || ''} onChange={(e) => set('site_name')(e.target.value)} />
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 text-sm text-gray-700">
        <span>Put the message on a card <span className="text-xs text-gray-500">(off: plain, like a letter)</span></span>
        <Switch checked={style.card !== false} onCheckedChange={(v) => setStyle((s) => ({ ...s, card: v }))} />
      </label>

      <div className="overflow-hidden rounded-xl border border-gray-200">
        <div className="border-b border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-gray-500">Preview</div>
        <iframe title="Email preview" srcDoc={preview} sandbox="" className="h-[520px] w-full bg-white" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => save.mutate(normalizeStyle(style))} disabled={!dirty || save.isPending} className="bg-brand hover:bg-brand-dark">
          {save.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save look'}
        </Button>
        {dirty && <Button type="button" variant="ghost" onClick={() => setStyle(status.brand_style || {})}>Undo changes</Button>}
        {Object.keys(status.brand_style || {}).length > 0 && !dirty && (
          <button type="button" onClick={() => save.mutate(null)} className="text-xs text-gray-500 underline hover:text-gray-700">Back to Waldo&rsquo;s look</button>
        )}
      </div>
    </div>
  );
}
