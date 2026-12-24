import React, { useState } from 'react';
import { waldo } from '@/api/waldoClient';
import { Button } from "@/components/ui/button";
import { MapPin, Check } from 'lucide-react';
import LocationSearchInput from './LocationSearchInput';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { countryLabel, t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

export default function HomeBaseSection({ user, onUpdate, compact = false }) {
  const hasHomeBase = !!user?.home_city;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    await waldo.functions.invoke('updateProfile', {
      home_city: selected.city,
      home_state: selected.state || '',
      home_country: selected.country,
      home_country_code: selected.country_code || '',
      home_lat: selected.lat,
      home_lng: selected.lng,
    });
    setSaving(false);
    setOpen(false);
    setSelected(null);
    onUpdate?.();
    toast.success(t('Home base updated'));
  };

  if (compact) {
    return (
      <>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className={`h-10 w-10 rounded-full ${hasHomeBase ? 'text-brand border-red-200 hover:bg-red-50' : 'text-amber-500 border-amber-200 hover:bg-amber-50'}`}
                onClick={() => setOpen(true)}
              >
                <MapPin className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {hasHomeBase
                ? t('Home base: {place}', { place: `${user.home_city}, ${countryLabel(user.home_country)}` })
                : t('Set home base')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>{hasHomeBase ? t('Update home base') : t('Set your home base')}</DialogTitle>
            </DialogHeader>
            {hasHomeBase && (
              <p className="text-sm text-gray-500 -mt-2">
                {tx('Currently: <0>{place}</0>', { place: `${user.home_city}, ${countryLabel(user.home_country)}` }, [<span className="font-medium text-gray-700" />])}
              </p>
            )}
            <LocationSearchInput
              placeholder={t('Search for your home city...')}
              onSelect={setSelected}
            />
            <Button
              onClick={handleSave}
              disabled={!selected || saving}
              className="bg-brand hover:bg-brand-dark w-full"
            >
              <Check className="w-3.5 h-3.5 me-1.5" />
              {saving ? t('Saving...') : t('Set Home Base')}
            </Button>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // Non-compact (used in Profile page)
  if (!hasHomeBase && !open) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer hover:bg-amber-100 transition-colors"
        onClick={() => setOpen(true)}
      >
        <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-amber-800">{t('Set your home base')}</p>
          <p className="text-xs text-amber-600">{t('Your default location when you\'re not on a trip')}</p>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
        <MapPin className="w-4 h-4 text-brand flex-shrink-0" />
        <span className="text-sm text-gray-700">
          {tx('Home base: <0>{place}</0>', { place: [user.home_city, countryLabel(user.home_country)].filter(Boolean).join(', ') }, [<span className="font-semibold" />])}
        </span>
        <button
          onClick={() => setOpen(true)}
          className="ms-auto text-xs text-gray-400 hover:text-gray-600 underline"
        >
          {t('Edit')}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
      <p className="text-sm font-semibold text-amber-800">
        {hasHomeBase ? t('Update home base') : t('Set your home base')}
      </p>
      <LocationSearchInput
        placeholder={t('Search for your home city...')}
        onSelect={setSelected}
      />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpen(false)}>{t('Cancel')}</Button>
        <Button
          size="sm"
          onClick={handleSave}
          disabled={!selected || saving}
          className="bg-brand hover:bg-brand-dark"
        >
          <Check className="w-3.5 h-3.5 me-1.5" />
          {saving ? t('Saving...') : t('Set Home Base')}
        </Button>
      </div>
    </div>
  );
}