import React, { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Loader2, Twitter, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

export default function TwitterConnectSection({ locations = [] }) {
  const [connection, setConnection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  const fetchConnection = useCallback(async () => {
    const res = await base44.functions.invoke('twitterGetConnection', {});
    setConnection(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchConnection();
  }, [fetchConnection]);

  const handleConnect = async () => {
    const res = await base44.functions.invoke('twitterOAuthStart', {});
    const { auth_url } = res.data;
    const popup = window.open(auth_url, '_blank', 'width=600,height=700');

    // When the popup closes, the user should have been redirected back to our callback page
    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        setLoading(true);
        fetchConnection();
      }
    }, 500);
  };

  const handleDisconnect = async () => {
    setLoading(true);
    await base44.functions.invoke('twitterDisconnect', {});
    setConnection({ connected: false });
    setLoading(false);
  };

  const handleToggleAutoSync = async (value) => {
    setConnection(prev => ({ ...prev, auto_sync: value }));
    await base44.functions.invoke('twitterToggleAutoSync', { auto_sync: value });
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setSyncResult(null);

    // Find current or most recent location
    const now = new Date();
    const current = locations.find(loc => {
      const start = new Date(loc.start_date);
      const end = loc.end_date ? new Date(loc.end_date) : new Date('2099-12-31');
      return start <= now && end >= now;
    }) || locations[0];

    if (!current) {
      setSyncResult({ success: false, message: 'No location found to sync.' });
      setSyncing(false);
      return;
    }

    const locationText = current.state
      ? `${current.city}, ${current.state}, ${current.country}`
      : `${current.city}, ${current.country}`;

    const res = await base44.functions.invoke('twitterSyncLocation', { location_text: locationText });
    if (res.data?.success) {
      setSyncResult({ success: true, message: `Updated Twitter location to "${locationText}"` });
    } else {
      setSyncResult({ success: false, message: res.data?.error || 'Sync failed' });
    }
    setSyncing(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-2">
        <Twitter className="w-5 h-5 text-[#1DA1F2]" />
        <h2 className="font-semibold text-gray-900">Twitter / X Location</h2>
      </div>
      <p className="text-sm text-gray-400 mb-5">
        Connect your Twitter account to automatically keep your Twitter profile location in sync with your current Waldo location.
      </p>

      {!connection?.connected ? (
        <Button
          onClick={handleConnect}
          className="bg-[#1DA1F2] hover:bg-[#1a8fd1] text-white gap-2"
        >
          <Twitter className="w-4 h-4" />
          Connect Twitter Account
        </Button>
      ) : (
        <div className="space-y-4">
          {/* Connected status */}
          <div className="flex items-center gap-2 text-sm text-green-600 font-medium">
            <CheckCircle className="w-4 h-4" />
            Connected as @{connection.twitter_username}
          </div>

          {/* Auto-sync toggle */}
          <div className="flex items-center justify-between py-3 border-t border-gray-100">
            <div>
              <p className="text-sm font-medium text-gray-900">Auto-sync location</p>
              <p className="text-xs text-gray-400">Automatically update Twitter when you add a new location</p>
            </div>
            <Switch
              checked={connection.auto_sync ?? true}
              onCheckedChange={handleToggleAutoSync}
            />
          </div>

          {/* Manual sync */}
          <div className="flex items-center justify-between py-3 border-t border-gray-100">
            <div>
              <p className="text-sm font-medium text-gray-900">Sync now</p>
              <p className="text-xs text-gray-400">Push your current location to Twitter immediately</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSyncNow}
              disabled={syncing}
              className="gap-1.5 shrink-0"
            >
              {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Sync now
            </Button>
          </div>

          {/* Sync result feedback */}
          {syncResult && (
            <div className={`flex items-center gap-2 text-sm rounded-lg px-3 py-2 ${
              syncResult.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
            }`}>
              {syncResult.success
                ? <CheckCircle className="w-4 h-4 shrink-0" />
                : <XCircle className="w-4 h-4 shrink-0" />}
              {syncResult.message}
            </div>
          )}

          {/* Disconnect */}
          <div className="pt-2 border-t border-gray-100">
            <button
              onClick={handleDisconnect}
              className="text-xs text-gray-400 hover:text-red-500 transition-colors"
            >
              Disconnect Twitter account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}