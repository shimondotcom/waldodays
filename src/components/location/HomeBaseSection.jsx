import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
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

export default function HomeBaseSection({ user, onUpdate, compact = false }) {
  const hasHomeBase = !!user?.home_city;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    await base44.functions.invoke('updateProfile', {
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
    toast.success('Home base updated');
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
                className={`h-9 w-9 ${hasHomeBase ? 'text-[#E53935] border-red-200 hover:bg-red-50' : 'text-amber-500 border-amber-200 hover:bg-amber-50'}`}
                onClick={() => setOpen(true)}
              >
                <MapPin className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {hasHomeBase
                ? `Home base: ${user.home_city}, ${user.home_country}`
                : 'Set home base'}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>{hasHomeBase ? 'Update home base' : 'Set your home base'}</DialogTitle>
            </DialogHeader>
            {hasHomeBase && (
              <p className="text-sm text-gray-500 -mt-2">
                Currently: <span className="font-medium text-gray-700">{user.home_city}, {user.home_country}</span>
              </p>
            )}
            <LocationSearchInput
              placeholder="Search for your home city..."
              onSelect={setSelected}
            />
            <Button
              onClick={handleSave}
              disabled={!selected || saving}
              className="bg-[#E53935] hover:bg-[#D32F2F] w-full"
            >
              <Check className="w-3.5 h-3.5 mr-1.5" />
              {saving ? 'Saving...' : 'Set Home Base'}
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
          <p className="text-sm font-semibold text-amber-800">Set your home base</p>
          <p className="text-xs text-amber-600">Your default location when you're not on a trip</p>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
        <MapPin className="w-4 h-4 text-[#E53935] flex-shrink-0" />
        <span className="text-sm text-gray-700">
          Home base: <span className="font-semibold">{user.home_city}{user.home_country ? `, ${user.home_country}` : ''}</span>
        </span>
        <button
          onClick={() => setOpen(true)}
          className="ml-auto text-xs text-gray-400 hover:text-gray-600 underline"
        >
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
      <p className="text-sm font-semibold text-amber-800">
        {hasHomeBase ? 'Update home base' : 'Set your home base'}
      </p>
      <LocationSearchInput
        placeholder="Search for your home city..."
        onSelect={setSelected}
      />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
        <Button
          size="sm"
          onClick={handleSave}
          disabled={!selected || saving}
          className="bg-[#E53935] hover:bg-[#D32F2F]"
        >
          <Check className="w-3.5 h-3.5 mr-1.5" />
          {saving ? 'Saving...' : 'Set Home Base'}
        </Button>
      </div>
    </div>
  );
}