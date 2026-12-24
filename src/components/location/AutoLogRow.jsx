import { formatDistanceToNow } from 'date-fns';
import { Loader2, Navigation } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { useWaldoApp } from '@/lib/waldoApp';

// Only inside the Waldo iPhone app (src/lib/waldoApp.js): turn automatic
// logging on or off. The app logs your city in the background. Shown on the
// Dashboard, under your current city.
export default function AutoLogRow() {
  const app = useWaldoApp();
  if (!app) return null;
  const last = app.lastCheckIn;

  return (
    <div className="border-t border-gray-100 px-5 py-4">
      <label className="flex items-center gap-3 cursor-pointer">
        <Navigation className="w-5 h-5 text-brand shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-medium text-ink">Log automatically</span>
          <span className="block text-sm text-gray-500 truncate">
            {app.autoCheckIn
              ? (last?.city
                ? `Last: ${last.city}${last.at ? ` · ${formatDistanceToNow(new Date(last.at), { addSuffix: true })}` : ''}`
                : 'On. Your city is logged each day.')
              : 'Logs your city each day, even when Waldo is closed.'}
          </span>
        </span>
        {app.busy
          ? <Loader2 className="w-5 h-5 animate-spin text-gray-400 shrink-0" />
          : <Switch checked={app.autoCheckIn} onCheckedChange={app.setAutoCheckIn} />}
      </label>
      {app.error && <p className="text-sm text-red-600 mt-2">{app.error}</p>}
    </div>
  );
}
