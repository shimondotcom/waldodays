import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Send, Loader2, MapPin, Check } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';

export default function RequestLocationDialog({ open, onOpenChange, connections, onSuccess, preSelectedConnection, isBulkRequest = false }) {
  const [selectedConnectionIds, setSelectedConnectionIds] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open) {
      if (isBulkRequest) {
        // Pre-select only connections without a home base set
        const allIds = connectionsWithoutHomeBase.map(c => c.id);
        setSelectedConnectionIds(allIds);
      } else if (preSelectedConnection) {
        setSelectedConnectionIds([preSelectedConnection.id]);
      } else {
        setSelectedConnectionIds([]);
      }
    }
  }, [open, preSelectedConnection, isBulkRequest]);

  const emailableConnections = (connections || []).filter(c => c.email || c.connected_user_email);
  const connectionsWithoutHomeBase = emailableConnections.filter(c => 
    c.home_base_status !== 'provided' && !c.connection_obj?.home_city && !c.home_city
  );

  const toggleSelection = (connectionId) => {
    setSelectedConnectionIds(prev => 
      prev.includes(connectionId) 
        ? prev.filter(id => id !== connectionId)
        : [...prev, connectionId]
    );
  };

  const selectAll = () => {
    setSelectedConnectionIds(connectionsWithoutHomeBase.map(c => c.id));
  };

  const deselectAll = () => {
    setSelectedConnectionIds([]);
  };

  const handleSend = async () => {
    if (selectedConnectionIds.length === 0) return;
    
    setSending(true);
    setError('');

    const requests = selectedConnectionIds.map(async (connectionId) => {
      const conn = emailableConnections.find(c => c.id === connectionId);
      if (!conn) return;
      
      const email = conn.email || conn.connected_user_email;
      const name = conn.name || conn.connected_user_name || email;

      await base44.functions.invoke('requestFriendLocation', {
        connection_id: conn.id,
        friend_email: email,
        friend_name: name,
      });
    });

    await Promise.all(requests);
    
    setSending(false);
    setSelectedConnectionIds([]);
    onOpenChange(false);
    onSuccess && onSuccess();
  };

  const handleClose = (open) => {
    if (!open) {
      setSelectedConnectionIds([]);
      setError('');
    }
    onOpenChange(open);
  };

  const allSelected = selectedConnectionIds.length === connectionsWithoutHomeBase.length && connectionsWithoutHomeBase.length > 0;
  const someSelected = selectedConnectionIds.length > 0 && selectedConnectionIds.length < connectionsWithoutHomeBase.length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#E53935]" />
            {isBulkRequest ? 'Request Home Bases' : 'Request Home Base'}
          </DialogTitle>
          <DialogDescription>
            {isBulkRequest 
              ? "Select connections to ask where they're based. They'll get a simple email and just tap their home city — no app needed."
              : "Ask this friend where they're based. They'll get a simple email and just tap their home city — no app needed."
            }
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end gap-2 mb-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={selectAll}
            disabled={allSelected || connectionsWithoutHomeBase.length === 0}
            className="text-xs h-8"
          >
            Select All
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={deselectAll}
            disabled={selectedConnectionIds.length === 0}
            className="text-xs h-8"
          >
            Deselect All
          </Button>
        </div>

        <div className="space-y-2 max-h-64 overflow-y-auto py-1 pr-1">
          {connectionsWithoutHomeBase.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-6">All your connections already have a home base set!</p>
          ) : (
            connectionsWithoutHomeBase.map((conn) => {
              const name = conn.name || conn.connected_user_name || conn.email || conn.connected_user_email;
              const email = conn.email || conn.connected_user_email;
              const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
              const isSelected = selectedConnectionIds.includes(conn.id);
              return (
                <div
                  key={conn.id}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all',
                    isSelected
                      ? 'border-[#E53935] bg-red-50'
                      : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                  )}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleSelection(conn.id)}
                    className="border-2 border-gray-300 data-[state=checked]:bg-[#E53935] data-[state=checked]:border-[#E53935]"
                  />
                  <Avatar className="w-9 h-9">
                    <AvatarImage src={conn.connected_user_avatar || conn.avatar} />
                    <AvatarFallback className="bg-[#E53935] text-white text-sm font-semibold">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 text-sm truncate">{name}</div>
                    <div className="text-xs text-gray-400 truncate">{email}</div>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#E53935] flex-shrink-0" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-between items-center pt-2">
          <span className="text-sm text-gray-600">
            {selectedConnectionIds.length} of {connectionsWithoutHomeBase.length} selected
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
            <Button
              onClick={handleSend}
              disabled={selectedConnectionIds.length === 0 || sending}
              className="bg-[#E53935] hover:bg-[#D32F2F] gap-2"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Ask {selectedConnectionIds.length > 1 ? `(${selectedConnectionIds.length})` : ''} Friend{selectedConnectionIds.length !== 1 ? 's' : ''}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}