import { useState } from 'react';
import { EyeOff, Globe2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

// What the owner sees above their travel history: who can see it, one button to
// show it or turn it off, and hiding single places for anyone who wants that.
export default function OwnerControls({ isPublic, editing, onEdit, onSave }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const setPublic = async (on) => {
    setSaving(true);
    setFailed(false);
    try {
      await onSave({ travel_history_public: on });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const Icon = isPublic ? Globe2 : Lock;
  let text = t('This is what people would see: countries and US states where you spent a night. Never dates or cities. New places are added as you go.');
  if (isPublic) text = t('Anyone with your profile link sees this. New places are added after your first night there.');
  if (editing) text = t('Tap a place to hide or show it. The city you’re in now still shows at the top of your profile.');

  return (
    <div className="rounded-2xl border border-dashed border-gray-300 p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="flex-1 min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
          {isPublic ? t('Your travel history is on your profile') : t('Only you can see this')}
        </p>
        <p className="mt-1 text-sm text-gray-500">{text}</p>
        {failed && <p role="alert" className="mt-1 text-sm text-red-600">{t('That didn’t save. Please try again.')}</p>}
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        <Button variant="outline" onClick={() => onEdit(!editing)} className="gap-1.5">
          {editing ? t('Done') : <><EyeOff className="w-4 h-4" />{' '}{t('Hide places')}</>}
        </Button>
        {isPublic ? (
          <Button variant="outline" disabled={saving} onClick={() => setPublic(false)}>{t('Turn off')}</Button>
        ) : (
          <Button disabled={saving} onClick={() => setPublic(true)} className="bg-brand hover:bg-brand-dark text-white">{t('Show on my profile')}</Button>
        )}
      </div>
    </div>
  );
}
