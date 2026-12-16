import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { myLocationsQuery } from '@/lib/locationsQuery';
import { canUse } from '@/lib/billing';
import ResidencyCalendar from '@/components/residency/ResidencyCalendar';
import PlusUpsell from '@/components/billing/PlusUpsell';
import { cn } from '@/lib/utils';

// Where you were on every day, by country or US state. Opened from the Days page.
export default function Calendar() {
  const { user } = useAuth();
  const [view, setView] = useState('global');
  const { data: locations = [], isLoading } = useQuery(myLocationsQuery);

  const pill = (id, label) => (
    <button
      onClick={() => setView(id)}
      className={cn(
        'px-4 py-2 rounded-full text-sm font-medium transition-all',
        view === id ? 'bg-brand text-white' : 'bg-surface border border-gray-200 text-gray-600 hover:bg-gray-50',
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <Link to="/Days" className="hidden md:inline-flex items-center gap-1 text-sm text-gray-500 hover:text-ink">
        <ChevronLeft className="w-4 h-4" /> Days
      </Link>
      <h1 className="font-display text-4xl text-ink px-1">Calendar</h1>

      {!canUse(user, 'residency_stats') ? (
        <PlusUpsell title="Every day, every country">
          See where you were on any date and how many days you've spent in each country and US state,
          for visas and tax residency. Part of Waldo Plus.
        </PlusUpsell>
      ) : (
        <>
          <div className="flex items-center gap-2">
            {pill('global', '🌍 Countries')}
            {pill('us', '🇺🇸 US states')}
          </div>
          {isLoading
            ? <div className="text-center py-12 text-gray-500">Loading…</div>
            : <ResidencyCalendar locations={locations} view={view} />}
        </>
      )}
    </div>
  );
}
