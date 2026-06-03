import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { MapPin, Check } from 'lucide-react';
import LocationSearchInput from '@/components/location/LocationSearchInput';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function SetConnectionHomeBaseDialog({ open, onOpenChange, connection, onSuccess }) {
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);

  // Use connection_obj.id if available (outgoing processed connection), else fall back to raw id
  // Incoming-only connections have id prefixed with "incoming_" and can't be directly updated
  const rawId = connection?.connection_obj?.id || connection?.id;
  const connectionId = rawId?.startsWith?.('incoming_') ? null : rawId;
  const currentHomeCity = connection?.connection_obj?.home_city || (connection?.current_location?.is_home_base ? connection?.current_location?.city : null);
  const displayName = connection?.name || connection?.connected_user_name || connection?.email || 'this contact';

  const handleSave = async () => {
    if (!selected || !connectionId) return;
    setSaving(true);
    await base44.entities.Connection.update(connectionId, {
      home_city: selected.city,
      home_state: selected.state || '',
      home_country: selected.country,
      home_country_code: selected.country_code || '',
      home_lat: selected.lat,
      home_lng: selected.lng,
      home_base_status: 'provided',
    });
    setSaving(false);
    setSelected(null);
    onSuccess?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setSelected(null); onOpenChange(v); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Set home base for {displayName}</DialogTitle>
        </DialogHeader>
        {currentHomeCity && (
          <p className="text-sm text-gray-500 -mt-2 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#E53935]" />
            Currently: <span className="font-medium text-gray-700 ml-1">{currentHomeCity}</span>
          </p>
        )}
        <LocationSearchInput
          placeholder="Search for their home city..."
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
  );
}