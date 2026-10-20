import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { CalendarDays, RefreshCw, Loader2 } from "lucide-react";
import { format, parseISO } from 'date-fns';

const CONNECTOR_ID = '6ad744bcfc261a4f7badd0d3';

export default function CalendarSyncCard({ onSynced }) {
  const [status, setStatus] = useState({ loading: true, connected: false, lastSyncedAt: null });
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState(null);

  const loadStatus = async () => {
    try {
      const response = await base44.functions.invoke('syncCalendarEvents', { action: 'status' });
      const data = response.data || {};
      setStatus({ loading: false, connected: !!data.connected, lastSyncedAt: data.lastSyncedAt || null });
    } catch (error) {
      setStatus({ loading: false, connected: false, lastSyncedAt: null });
    }
  };

  const runSync = async () => {
    setWorking(true);
    setMessage(null);
    try {
      const response = await base44.functions.invoke('syncCalendarEvents', { action: 'sync' });
      const data = response.data || {};
      if (!data.connected) {
        setStatus({ loading: false, connected: false, lastSyncedAt: null });
        setMessage('Calendar is not connected.');
      } else {
        if (data.error) {
          setMessage('Google Calendar could not be read. Try again shortly.');
        } else {
          setStatus({ loading: false, connected: true, lastSyncedAt: data.lastSyncedAt });
          setMessage(
            data.created > 0
              ? `${data.created} new location${data.created === 1 ? '' : 's'} added from your calendar.`
              : 'Your calendar is up to date.'
          );
          if (onSynced) onSynced();
        }
      }
    } catch (error) {
      setMessage('Sync failed. Please try again.');
    } finally {
      setWorking(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleConnect = async () => {
    const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
    const popup = window.open(url, '_blank');
    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        runSync();
      }
    }, 500);
  };

  const handleDisconnect = async () => {
    setWorking(true);
    await base44.connectors.disconnectAppUser(CONNECTOR_ID);
    setStatus({ loading: false, connected: false, lastSyncedAt: null });
    setMessage('Google Calendar disconnected.');
    setWorking(false);
  };

  if (status.loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 px-4 py-3 flex items-center gap-2 text-sm text-gray-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Checking calendar connection...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 px-4 py-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
            <CalendarDays className="w-4 h-4 text-[#E53935]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-gray-900">Google Calendar</div>
            <div className="text-xs text-gray-500 truncate">
              {status.connected
                ? status.lastSyncedAt
                  ? `Last synced ${format(parseISO(status.lastSyncedAt), 'MMM d, HH:mm')}`
                  : 'Connected'
                : 'Create locations automatically from your events'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status.connected ? (
            <>
              <Button
                size="sm"
                onClick={runSync}
                disabled={working}
                className="bg-[#E53935] hover:bg-[#D32F2F] gap-1.5"
              >
                {working ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Sync now
              </Button>
              <Button size="sm" variant="ghost" onClick={handleDisconnect} disabled={working} className="text-gray-400">
                Disconnect
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={handleConnect} className="bg-[#E53935] hover:bg-[#D32F2F] gap-1.5">
              <CalendarDays className="w-4 h-4" /> Connect
            </Button>
          )}
        </div>
      </div>

      {message && <div className="text-xs text-gray-500 mt-2">{message}</div>}
    </div>
  );
}