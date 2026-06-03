import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { MapPin, Pencil, Check, X } from 'lucide-react';
import LocationSearchInput from './LocationSearchInput';
import { toast } from 'sonner';

export default function HomeBaseSection({ user, onUpdate }) {
  const hasHomeBase = !!user?.home_city;
  const [editing, setEditing] = useState(false);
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
    setEditing(false);
    setSelected(null);
    onUpdate?.();
    toast.success('Home base updated');
  };

  if (!hasHomeBase && !editing) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer hover:bg-amber-100 transition-colors"
        onClick={() => setEditing(true)}
      >
        <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-amber-800">Set your home base</p>
          <p className="text-xs text-amber-600">Your default location when you're not on a trip</p>
        </div>
        <Pencil className="w-3.5 h-3.5 text-amber-500 ml-auto" />
      </div>
    );
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
        <MapPin className="w-4 h-4 text-[#E53935] flex-shrink-0" />
        <span className="text-sm text-gray-700">
          Home base: <span className="font-semibold">{user.home_city}{user.home_country ? `, ${user.home_country}` : ''}</span>
        </span>
        <button
          onClick={() => setEditing(true)}
          className="ml-auto text-gray-400 hover:text-gray-600 transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
        <p className="text-sm font-semibold text-amber-800">
          {hasHomeBase ? 'Update home base' : 'Set your home base'}
        </p>
        {hasHomeBase && (
          <button onClick={() => setEditing(false)} className="ml-auto text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <LocationSearchInput
        placeholder="Search for your home city..."
        onSelect={setSelected}
      />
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
  );
}