import { formatDistanceToNow } from 'date-fns';
import { Loader2, Navigation } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { useWaldoApp } from '@/lib/waldoApp';

// Only inside the Waldo iPhone app (src/lib/waldoApp.js): turn automatic
// check-ins on or off. The app does the checking in, in the background.
export default function AutoCheckInCard() {
  const app = useWaldoApp();
  if (!app) return null;
  const last = app.lastCheckIn;

  return (
    <div className="bg-surface rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand/10 flex items-center justify-center shrink-0">
          <Navigation className="w-5 h-5 text-brand" />
        </div>
        <div className="flex-1 min-w-0">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span>
              <span className="block font-semibold text-ink">Check in automatically</span>
              <span className="block text-sm text-gray-500 mt-1">
                Waldo adds a trip when you arrive in a new city. Only the city is shared.
              </span>
            </span>
            {app.busy
              ? <Loader2 className="w-5 h-5 animate-spin text-gray-400 shrink-0" />
              : <Switch checked={app.autoCheckIn} onCheckedChange={app.setAutoCheckIn} />}
          </label>
          {app.error && <p className="text-sm text-red-600 mt-3">{app.error}</p>}
          {app.autoCheckIn && last?.city && (
            <p className="text-xs text-gray-400 mt-3">
              Last check-in: {last.city}{last.country ? `, ${last.country}` : ''}
              {last.at ? `, ${formatDistanceToNow(new Date(last.at), { addSuffix: true })}` : ''}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
