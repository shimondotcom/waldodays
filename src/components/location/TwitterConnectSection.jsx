import React, { useState, useEffect, useCallback } from 'react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Loader2, Twitter, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

function errorMessage(err, fallback) {
  return err?.response?.data?.error || err?.message || fallback;
}

export default function TwitterConnectSection() {
  const [connection, setConnection] = useState({ connected: false });
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  const fetchConnection = useCallback(async () => {
    try {
      const res = await waldo.functions.invoke('twitterGetConnection', {});
      setConnection(res.data);
      return res.data;
    } catch (err) {
      setSyncResult({ success: false, message: errorMessage(err, 'Could not load your X connection.') });
      return null;
    }
  }, []);

  useEffect(() => {
    fetchConnection();
  }, [fetchConnection]);

  const handleConnect = async () => {
    setSyncResult(null);
    setConnecting(true);
    // Open the popup straight from the click so it isn't blocked, then point it at X.
    const popup = window.open('', '_blank', 'width=600,height=700');
    let authUrl;
    try {
      const res = await waldo.functions.invoke('twitterOAuthStart', {});
      authUrl = res.data?.auth_url;
      if (!authUrl) throw new Error('X did not return a sign-in link.');
    } catch (err) {
      popup?.close();
      setConnecting(false);
      setSyncResult({ success: false, message: errorMessage(err, 'Could not start connecting to X.') });
      return;
    }
    if (popup) {
      popup.location.href = authUrl;
    } else {
      window.location.href = authUrl;
      return;
    }

    // When the popup closes, the callback page has saved the connection.
    const timer = setInterval(async () => {
      if (popup.closed) {
        clearInterval(timer);
        const conn = await fetchConnection();
        setConnecting(false);
        if (conn?.connected && conn.last_synced_location) {
          setSyncResult({ success: true, message: `X location set to "${conn.last_synced_location}"` });
        } else if (conn?.last_sync_error) {
          setSyncResult({ success: false, message: conn.last_sync_error });
        }
      }
    }, 500);
  };

  const handleDisconnect = async () => {
    try {
      await waldo.functions.invoke('twitterDisconnect', {});
      setConnection({ connected: false });
      setSyncResult(null);
    } catch (err) {
      setSyncResult({ success: false, message: errorMessage(err, 'Could not disconnect X.') });
    }
  };

  const handleToggleAutoSync = async (value) => {
    setConnection(prev => ({ ...prev, auto_sync: value }));
    try {
      const res = await waldo.functions.invoke('twitterToggleAutoSync', { auto_sync: value });
      if (res.data?.sync_error) {
        setSyncResult({ success: false, message: res.data.sync_error });
      } else if (res.data?.synced?.location) {
        setSyncResult({ success: true, message: `X location set to "${res.data.synced.location}"` });
      }
      fetchConnection();
    } catch (err) {
      setConnection(prev => ({ ...prev, auto_sync: !value }));
      setSyncResult({ success: false, message: errorMessage(err, 'Could not change auto-sync.') });
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      // The server works out the current location (today's stay, else home base).
      const res = await waldo.functions.invoke('twitterSyncLocation', {});
      setSyncResult({ success: true, message: `X location set to "${res.data.location}"` });
      fetchConnection();
    } catch (err) {
      setSyncResult({ success: false, message: errorMessage(err, 'Sync failed') });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="bg-surface rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-2">
        <Twitter className="w-5 h-5 text-[#1DA1F2]" />
        <h2 className="font-semibold text-gray-900">Twitter / X Location</h2>
      </div>
      <p className="text-sm text-gray-400 mb-5">
        Connect your Twitter account to automatically keep your Twitter profile location in sync with your current Waldo location.
      </p>

      {!connection?.connected ? (
        <div className="space-y-4">
        <Button
          onClick={handleConnect}
          disabled={connecting}
          className="bg-[#1DA1F2] hover:bg-[#1a8fd1] text-white gap-2"
        >
          {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Twitter className="w-4 h-4" />}
          Connect Twitter Account
        </Button>
        {syncResult && !syncResult.success && (
          <div className="flex items-center gap-2 text-sm rounded-lg px-3 py-2 bg-red-50 text-red-600">
            <XCircle className="w-4 h-4 shrink-0" />
            {syncResult.message}
          </div>
        )}
        </div>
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
              <p className="text-xs text-gray-400">Update X whenever you post a location or a trip starts or ends</p>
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
              <p className="text-xs text-gray-400">
                {connection.last_synced_location
                  ? `On X now: "${connection.last_synced_location}"`
                  : 'Push your current location to X immediately'}
              </p>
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
          {!syncResult && connection.auto_sync !== false && connection.last_sync_error && (
            <div className="flex items-center gap-2 text-sm rounded-lg px-3 py-2 bg-red-50 text-red-600">
              <XCircle className="w-4 h-4 shrink-0" />
              Last auto-sync failed: {connection.last_sync_error}
            </div>
          )}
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