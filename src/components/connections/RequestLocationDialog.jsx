import { useState, useEffect } from 'react';
import { waldo } from '@/api/waldoClient';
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
import { connectionPlace, untilLabel } from '../../../supabase/functions/_shared/whereAreYou.js';

// "Where are you?": email people a one-time question. They answer with a city
// and how long they're there; nothing is tracked. Used for one person (from
// their menu) and for everyone at once (the Connections toolbar).
export default function RequestLocationDialog({ open, onOpenChange, connections, onSuccess, preSelectedConnection, isBulkRequest = false }) {
  const [selectedConnectionIds, setSelectedConnectionIds] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const emailableConnections = (connections || []).filter(c => c.email || c.connected_user_email);
  // Worth asking: no answer that still holds, and no question already waiting.
  const hasFreshAnswer = (c) => {
    const place = connectionPlace(c.connection_obj || c);
    return place && !place.is_home_base;
  };
  const isWaiting = (c) => (c.home_base_status || c.connection_obj?.home_base_status) === 'pending';
  const worthAsking = emailableConnections.filter(c => !hasFreshAnswer(c) && !isWaiting(c));

  useEffect(() => {
    if (!open) return;
    if (isBulkRequest) setSelectedConnectionIds(worthAsking.map(c => c.id));
    else if (preSelectedConnection) setSelectedConnectionIds([preSelectedConnection.id]);
    else setSelectedConnectionIds([]);
    // Only when the dialog opens: the list itself refreshes in the background.
  }, [open, preSelectedConnection, isBulkRequest]);

  // What we know about someone, under their name.
  const statusLine = (c) => {
    const place = connectionPlace(c.connection_obj || c);
    if (isWaiting(c)) return 'Asked already, waiting for an answer';
    if (place && !place.is_home_base) return `In ${place.city} ${untilLabel(place.until)}`;
    if (place) return `Lives in ${place.city}`;
    return c.email || c.connected_user_email;
  };

  const toggleSelection = (connectionId) => {
    setSelectedConnectionIds(prev => 
      prev.includes(connectionId) 
        ? prev.filter(id => id !== connectionId)
        : [...prev, connectionId]
    );
  };

  const selectAll = () => {
    setSelectedConnectionIds(emailableConnections.map(c => c.id));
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

      const res = await waldo.functions.invoke('requestFriendLocation', {
        connection_id: conn.id,
        friend_email: email,
        friend_name: name,
      });
      if (res?.error || res?.data?.error) throw new Error(res?.data?.error || 'failed');
    });

    const results = await Promise.allSettled(requests);
    const failed = results.filter(r => r.status === 'rejected').length;
    setSending(false);
    if (failed) {
      setError(failed === results.length
        ? "Couldn't send. Please try again."
        : `Sent to ${results.length - failed}, but ${failed} couldn't be sent. Try those again.`);
      onSuccess && onSuccess({ sent: results.length - failed, partial: true });
      return;
    }
    setSelectedConnectionIds([]);
    onOpenChange(false);
    onSuccess && onSuccess({ sent: results.length });
  };

  const handleClose = (open) => {
    if (!open) {
      setSelectedConnectionIds([]);
      setError('');
    }
    onOpenChange(open);
  };

  const allSelected = selectedConnectionIds.length === emailableConnections.length && emailableConnections.length > 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-brand" />
            Where are you?
          </DialogTitle>
          <DialogDescription>
            {isBulkRequest
              ? "Ask your people where they are right now. Each gets one short email, picks their city and says how long they're there (a day, a week, or they live there). One answer, one time: no tracking, no app needed."
              : "Ask where they are right now. They get one short email, pick their city and say how long they're there. One answer, one time: no tracking, no app needed."
            }
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end gap-2 mb-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={selectAll}
            disabled={allSelected || emailableConnections.length === 0}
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
          {emailableConnections.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-6">Add someone with an email address to ask where they are.</p>
          ) : (
            emailableConnections.map((conn) => {
              const name = conn.name || conn.connected_user_name || conn.email || conn.connected_user_email;
              const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
              const isSelected = selectedConnectionIds.includes(conn.id);
              return (
                <div
                  key={conn.id}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all',
                    isSelected
                      ? 'border-brand bg-red-50'
                      : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                  )}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleSelection(conn.id)}
                    className="border-2 border-gray-300 data-[state=checked]:bg-brand data-[state=checked]:border-brand"
                  />
                  <Avatar className="w-9 h-9">
                    <AvatarImage src={conn.connected_user_avatar || conn.avatar} />
                    <AvatarFallback className="bg-brand text-white text-sm font-semibold">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 text-sm truncate">{name}</div>
                    <div className="text-xs text-gray-400 truncate">{statusLine(conn)}</div>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-brand flex-shrink-0" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-between items-center pt-2">
          <span className="text-sm text-gray-600">
            {selectedConnectionIds.length} of {emailableConnections.length} selected
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
            <Button
              onClick={handleSend}
              disabled={selectedConnectionIds.length === 0 || sending}
              className="bg-brand hover:bg-brand-dark gap-2"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {selectedConnectionIds.length > 1 ? `Ask ${selectedConnectionIds.length} people` : 'Ask'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}