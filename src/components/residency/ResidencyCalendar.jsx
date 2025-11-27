import React, { useMemo } from 'react';
import { parseISO, differenceInDays, subDays, startOfYear, endOfYear, isWithinInterval, eachDayOfInterval, format } from 'date-fns';
import { cn } from "@/lib/utils";

// Country to region mapping
const REGION_MAP = {
  'IL': 'IL',
  'Israel': 'IL',
  'US': 'US',
  'United States': 'US',
  'PT': 'PT',
  'Portugal': 'PT',
  'DE': 'EU',
  'Germany': 'EU',
  'FR': 'EU',
  'France': 'EU',
  'IT': 'EU',
  'Italy': 'EU',
  'ES': 'EU',
  'Spain': 'EU',
  'NL': 'EU',
  'Netherlands': 'EU',
  'GB': 'GB',
  'United Kingdom': 'GB',
  'ZA': 'ZA',
  'South Africa': 'ZA',
  'CA': 'CA',
  'Canada': 'CA',
  'MX': 'MX',
  'Mexico': 'MX',
  'PL': 'EU',
  'Poland': 'EU',
};

const FLAG_EMOJIS = {
  'IL': '🇮🇱',
  'US': '🇺🇸',
  'PT': '🇵🇹',
  'EU': '🇪🇺',
  'DE': '🇩🇪',
  'GB': '🇬🇧',
  'ZA': '🇿🇦',
  'CA': '🇨🇦',
  'MX': '🇲🇽',
  'NA': '⬜',
};

export default function ResidencyCalendar({ locations, view = 'global' }) {
  const calculations = useMemo(() => {
    const today = new Date();
    const last183Start = subDays(today, 183);
    const last365Start = subDays(today, 365);
    
    // Expand all location events into individual days
    const expandDays = (startDate, endDate) => {
      const start = parseISO(startDate);
      const end = endDate ? parseISO(endDate) : today;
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
            const region = REGION_MAP[loc.country] || REGION_MAP[loc.country_code] || 'Other';
            counts[region] = (counts[region] || 0) + 1;
            totalAssigned++;
          }
        });
      });
      
      const totalDays = differenceInDays(intervalEnd, intervalStart) + 1;
      const unassigned = totalDays - totalAssigned;
      if (unassigned > 0) {
        counts['NA'] = unassigned;
      }
      
      return counts;
    };

    // Count by calendar year
    const countByYear = (year) => {
      const start = startOfYear(new Date(year, 0, 1));
      const end = year === today.getFullYear() ? today : endOfYear(new Date(year, 0, 1));
      return countDaysInInterval(start, end);
    };

    return {
      last183: countDaysInInterval(last183Start, today),
      last365: countDaysInInterval(last365Start, today),
      year2025: countByYear(2025),
      year2024: countByYear(2024),
      year2023: countByYear(2023),
    };
  }, [locations]);

  const renderRow = (label, data) => {
    const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
    const total = entries.filter(([k]) => k !== 'NA').reduce((sum, [, v]) => sum + v, 0);
    
    return (
      <tr className="border-b border-gray-100">
        <td className="py-4 pr-4 text-sm text-gray-600 font-medium whitespace-nowrap">{label}</td>
        {entries.slice(0, 6).map(([region, days]) => (
          <td key={region} className="py-4 px-4 text-center">
            <div className="flex flex-col items-center">
              <span className="text-sm text-gray-600">{region}</span>
              <span className="text-lg">{FLAG_EMOJIS[region] || '🏳️'}</span>
              <span className="text-sm font-semibold text-gray-900">{days}d</span>
            </div>
          </td>
        ))}
        <td className="py-4 px-4 text-center">
          <div className="flex flex-col items-center">
            <span className="text-sm text-gray-600">Total</span>
            <span className="text-lg">📊</span>
            <span className="text-sm font-semibold text-gray-900">{total}d</span>
          </div>
        </td>
        {data['NA'] && (
          <td className="py-4 px-4 text-center">
            <div className="flex flex-col items-center">
              <span className="text-xs text-gray-400">NA</span>
              <span className="text-xs text-gray-400">(unassigned)</span>
              <span className="text-sm text-gray-400">{data['NA']}d</span>
            </div>
          </td>
        )}
      </tr>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      {/* Tabs */}
      <div className="flex items-center justify-center gap-4 py-4 border-b border-gray-100">
        <button className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
          view === 'global' ? "bg-[#E53935] text-white" : "text-gray-600 hover:bg-gray-100"
        )}>
          🌍 Global
        </button>
        <button className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
          view === 'us' ? "bg-[#E53935] text-white" : "text-gray-600 hover:bg-gray-100"
        )}>
          🇺🇸 US
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <tbody>
            {renderRow('Last 183 days', calculations.last183)}
            {renderRow('Last 365 days', calculations.last365)}
            {renderRow('2025', calculations.year2025)}
            {renderRow('2024', calculations.year2024)}
            {renderRow('2023', calculations.year2023)}
          </tbody>
        </table>
      </div>
    </div>
  );
}