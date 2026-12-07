import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Camera, Loader2 } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { squareAvatar } from '@/lib/avatarImage';
import { GROUP_CATEGORIES, JOIN_OPTIONS, VISIBILITY_OPTIONS } from '@/lib/groups';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import GroupIcon from './GroupIcon';

const EMPTY = { name: '', description: '', icon: '', category: 'community', visibility: 'public', join_policy: 'request' };

// Create a group, or edit one (pass `group`). onSave gets the fields and
// returns a promise; the dialog stays open if it rejects.
export default function GroupFormDialog({ open, onOpenChange, group, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);

  useEffect(() => {
    if (open) setForm(group ? { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, group[k] ?? EMPTY[k]])) } : EMPTY);
  }, [open, group]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const pickIcon = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const square = await squareAvatar(file);
      const { file_url } = await waldo.integrations.Core.UploadFile({ file: square });
      set('icon', file_url);
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSave({ ...form, name: form.name.trim(), description: form.description.trim() });
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message || "Couldn't save the group");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl bg-surface p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl font-normal text-ink">{group ? 'Edit group' : 'Create a group'}</DialogTitle>
          <DialogDescription>
            {group ? 'Changes show to members and on the group’s page straight away.' : 'A place for a class, a team or a community to share updates, without everyone adding each other.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5 mt-2">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="relative group/icon"
              aria-label="Choose a group icon"
            >
              <GroupIcon group={{ ...form, name: form.name || '?', id: group?.id }} className="w-20 h-20 text-3xl" rounded="rounded-2xl" />
              <span className="absolute inset-0 rounded-2xl bg-black/40 text-white flex items-center justify-center opacity-0 group-hover/icon:opacity-100 transition-opacity">
                <Camera className="w-5 h-5" />
              </span>
              {uploading && <Loader2 className="absolute inset-0 m-auto w-5 h-5 animate-spin text-white" />}
            </button>
            <div className="text-sm text-gray-600">
              <p className="font-medium text-ink">Group icon</p>
              <p>Shown next to every update posted in the group.</p>
              {form.icon && <button type="button" className="mt-1 text-xs text-gray-500 hover:text-ink underline" onClick={() => set('icon', '')}>Remove</button>}
            </div>
            <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => { pickIcon(e.target.files?.[0]); e.target.value = ''; }} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="group-name">Name</Label>
            <Input id="group-name" value={form.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="MHHS Class of 2003" required />
          </div>

          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={form.category} onValueChange={(v) => set('category', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {GROUP_CATEGORIES.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="group-description">About <span className="font-normal text-gray-500">(optional)</span></Label>
            <Textarea id="group-description" value={form.description} maxLength={1000} onChange={(e) => set('description', e.target.value)} placeholder="Who it's for and what gets shared here." className="min-h-[80px]" />
          </div>

          <Choice label="Who can find it" options={VISIBILITY_OPTIONS} value={form.visibility} onChange={(v) => set('visibility', v)} />
          <Choice label="Joining" options={JOIN_OPTIONS} value={form.join_policy} onChange={(v) => set('join_policy', v)} />

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!form.name.trim() || saving || uploading} className="bg-brand hover:bg-brand-dark rounded-full px-6">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : group ? 'Save' : 'Create group'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-ink mb-2">{label}</legend>
      <div className="grid sm:grid-cols-2 gap-2">
        {options.map(([v, title, help]) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={cn(
              'text-left rounded-2xl border p-3 transition-colors',
              value === v ? 'border-ink bg-paper ring-1 ring-ink' : 'border-gray-200 hover:border-gray-300',
            )}
          >
            <span className="block text-sm font-medium text-ink">{title}</span>
            <span className="block text-xs text-gray-600 mt-0.5">{help}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
