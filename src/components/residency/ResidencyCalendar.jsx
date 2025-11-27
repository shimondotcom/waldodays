import React, { useMemo } from 'react';
import { parseISO, differenceInDays, subDays, startOfYear, endOfYear, isWithinInterval, eachDayOfInterval, format } from 'date-fns';
import { cn } from "@/lib/utils";

// Get region code from country name or code
const getRegionCode = (country, countryCode) => {
  // US detection
  if (country === 'US' || country === 'United States' || country === 'USA' || countryCode === 'US') {
    return 'US';
  }
  // Return country code if available, otherwise use first 2 chars of country name
  return countryCode || country?.substring(0, 2)?.toUpperCase() || 'Other';
};

export default function ResidencyCalendar({ locations, view = 'global' }) {
  const RESIDENCY_THRESHOLD = 183;

  const calculations = useMemo(() => {
    if (!locations || locations.length === 0) return null;

    const today = new Date();
    const last183Start = subDays(today, 183);
    const last365Start = subDays(today, 365);
    
    // Expand all location events into individual days
    const expandDays = (startDate, endDate) => {
      const start = parseISO(startDate);
      // Use min of end date and today to not count future days
      const endDate2 = endDate ? parseISO(endDate) : today;
      const end = endDate2 > today ? today : endDate2;
      // If start is in the future, return empty array
      if (start > today) return [];
      return eachDayOfInterval({ start, end });
    };

    // Count days per region for a given interval
    const countDaysInInterval = (intervalStart, intervalEnd) => {
      const counts = {};
      let totalAssigned = 0;
      
      locations.forEach(loc => {
        const days = expandDays(loc.start_date, loc.end_date);
        days.forEach(day => {
          if (isWithinInterval(day, { start: intervalStart, end: intervalEnd })) {
            const region = getRegionCode(loc.country, loc.country_code);
            counts[region] = (counts[region] || 0) + 1;
            totalAssigned++;
          }
        });
      });
      
      return { counts, totalAssigned };
    };

    // Count by calendar year
    const countByYear = (year) => {
      const start = startOfYear(new Date(year, 0, 1));
      const end = year === today.getFullYear() ? today : endOfYear(new Date(year, 0, 1));
      return countDaysInInterval(start, end);
    };

    const last183 = countDaysInInterval(last183Start, today);
    const last365 = countDaysInInterval(last365Start, today);
    const year2025 = countByYear(2025);
    const year2024 = countByYear(2024);
    const year2023 = countByYear(2023);

    // Check if US has any days
    const hasUSData = [last183, last365, year2025, year2024, year2023].some(
      data => data.counts['US'] > 0
    );

    // Check if any region has data (global shows all)
    const hasGlobalData = [last183, last365, year2025, year2024, year2023].some(
      data => Object.keys(data.counts).length > 0
    );

    return {
      last183: last183.counts,
      last365: last365.counts,
      year2025: year2025.counts,
      year2024: year2024.counts,
      year2023: year2023.counts,
      hasUSData,
      hasGlobalData,
    };
  }, [locations]);

  // No locations - show empty state
  if (!calculations) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
        <p className="text-gray-500">No location data yet.</p>
        <p className="text-gray-400 text-sm mt-1">Add locations to track your residency status.</p>
      </div>
    );
  }

  const renderRow = (label, data) => {
    const entries = Object.entries(data)
      .filter(([region]) => {
        if (view === 'us') return region === 'US';
        return true; // Global shows all regions
      })
      .sort((a, b) => b[1] - a[1]);
    
    if (entries.length === 0) return null;

    const total = entries.reduce((sum, [, v]) => sum + v, 0);
    const hasResidency = entries.some(([, days]) => days >= RESIDENCY_THRESHOLD);
    
    return (
      <tr className="border-b border-gray-100 last:border-b-0">
        <td className="py-4 pr-4 text-sm text-gray-600 font-medium whitespace-nowrap">{label}</td>
        {entries.slice(0, 5).map(([region, days]) => {
          const isResidency = days >= RESIDENCY_THRESHOLD;
          return (
            <td key={region} className="py-4 px-4 text-center">
              <div className="flex flex-col items-center">
                <span className="text-sm text-gray-600 font-medium">{region}</span>
                <span className={cn(
                  "text-sm font-semibold",
                  isResidency ? "text-green-600" : "text-gray-900"
                )}>
                  {days}d
                </span>
                {isResidency && (
                  <span className="text-xs text-green-600 font-medium">Residency</span>
                )}
              </div>
            </td>
          );
        })}
        <td className="py-4 px-4 text-center">
          <div className="flex flex-col items-center">
            <span className="text-lg">📊</span>
            <span className="text-sm font-semibold text-gray-900">{total}d</span>
          </div>
        </td>
      </tr>
    );
  };

  // Check if current view has data
  const hasDataForView = view === 'us' ? calculations.hasUSData : calculations.hasGlobalData;

  if (!hasDataForView) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
        <p className="text-gray-500">No {view === 'us' ? 'US' : 'global'} location data.</p>
        <p className="text-gray-400 text-sm mt-1">
          {view === 'us' ? 'Add US locations to track residency.' : 'Add international locations to track.'}
        </p>
      </div>
    );
  }

  const rows = [
    renderRow('Last 183 days', calculations.last183),
    renderRow('Last 365 days', calculations.last365),
    renderRow('2025', calculations.year2025),
    renderRow('2024', calculations.year2024),
    renderRow('2023', calculations.year2023),
  ].filter(Boolean);

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <tbody>
            {rows}
          </tbody>
        </table>
      </div>
    </div>
  );
}