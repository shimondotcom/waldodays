import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Send, Loader2, MapPin } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

export default function RequestLocationDialog({ open, onOpenChange, connections, onSuccess, preSelectedConnection }) {
  const [selectedConnectionId, setSelectedConnectionId] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && preSelectedConnection) {
      setSelectedConnectionId(preSelectedConnection.id);
    }
  }, [open, preSelectedConnection]);

  const emailableConnections = (connections || []).filter(c => c.email || c.connected_user_email);

  const handleSend = async () => {
    if (!selectedConnectionId) return;
    const conn = emailableConnections.find(c => c.id === selectedConnectionId);
    if (!conn) return;

    setSending(true);
    setError('');
    const email = conn.email || conn.connected_user_email;
    const name = conn.name || conn.connected_user_name || email;

    const res = await base44.functions.invoke('requestFriendLocation', {
      connection_id: conn.id,
      friend_email: email,
      friend_name: name,
    });
    const data = res.data;
    setSending(false);

    if (data?.error) {
      setError(data.error);
    } else {
      setSelectedConnectionId(null);
      onOpenChange(false);
      onSuccess && onSuccess();
    }
  };

  const handleClose = (open) => {
    if (!open) {
      setSelectedConnectionId(null);
      setError('');
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#E53935]" />
            Request a Location
          </DialogTitle>
          <DialogDescription>
            Choose a friend to send a location request to. They'll get an email and can share their city with you for a set period.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 max-h-64 overflow-y-auto py-1 pr-1">
          {emailableConnections.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-6">No connections with email addresses found.</p>
          ) : (
            emailableConnections.map((conn) => {
              const name = conn.name || conn.connected_user_name || conn.email || conn.connected_user_email;
              const email = conn.email || conn.connected_user_email;
              const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
              const isSelected = selectedConnectionId === conn.id;
              return (
                <button
                  key={conn.id}
                  onClick={() => setSelectedConnectionId(isSelected ? null : conn.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all outline-none focus:outline-none',
                    isSelected
                      ? 'border-[#E53935] bg-red-50'
                      : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                  )}
                >
                  <Avatar className="w-9 h-9">
                    <AvatarImage src={conn.connected_user_avatar || conn.avatar} />
                    <AvatarFallback className="bg-[#E53935] text-white text-sm font-semibold">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 text-sm truncate">{name}</div>
                    <div className="text-xs text-gray-400 truncate">{email}</div>
                  </div>
                  {isSelected && (
                    <div className="w-4 h-4 rounded-full bg-[#E53935] flex items-center justify-center flex-shrink-0">
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
          <Button
            onClick={handleSend}
            disabled={!selectedConnectionId || sending}
            className="bg-[#E53935] hover:bg-[#D32F2F] gap-2"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}