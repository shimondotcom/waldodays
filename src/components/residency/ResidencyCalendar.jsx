import React, { useMemo } from 'react';
import { parseISO, differenceInDays, subDays, startOfYear, endOfYear, isWithinInterval, eachDayOfInterval } from 'date-fns';

// Country code to flag emoji
const getFlagEmoji = (countryCode) => {
  if (!countryCode || countryCode.length !== 2) return '🏳️';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt());
  return String.fromCodePoint(...codePoints);
};

// Get region code from country name or code
const getRegionCode = (country, countryCode) => {
  if (country === 'US' || country === 'United States' || country === 'USA' || countryCode === 'US') {
    return 'US';
  }
  return countryCode || country?.substring(0, 2)?.toUpperCase() || 'NA';
};

export default function ResidencyCalendar({ locations, view = 'global' }) {
  const calculations = useMemo(() => {
    if (!locations || locations.length === 0) return null;

    const today = new Date();
    const last183Start = subDays(today, 183);
    const last365Start = subDays(today, 365);
    
    const expandDays = (startDate, endDate) => {
      const start = parseISO(startDate);
      const endDate2 = endDate ? parseISO(endDate) : today;
      const end = endDate2 > today ? today : endDate2;
      if (start > today) return [];
      return eachDayOfInterval({ start, end });
    };

    const countDaysInInterval = (intervalStart, intervalEnd) => {
      const counts = {};
      let totalDays = differenceInDays(intervalEnd, intervalStart) + 1;
      let assignedDays = 0;
      
      locations.forEach(loc => {
        const days = expandDays(loc.start_date, loc.end_date);
        days.forEach(day => {
          if (isWithinInterval(day, { start: intervalStart, end: intervalEnd })) {
            const region = getRegionCode(loc.country, loc.country_code);
            counts[region] = (counts[region] || 0) + 1;
            assignedDays++;
          }
        });
      });
      
      // Calculate unassigned days
      const unassigned = totalDays - assignedDays;
      if (unassigned > 0) {
        counts['NA'] = unassigned;
      }
      
      return counts;
    };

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

  if (!calculations) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
        <p className="text-gray-500">No location data yet.</p>
        <p className="text-gray-400 text-sm mt-1">Add locations to track your residency status.</p>
      </div>
    );
  }

  const renderCell = (code, days, isTotal = false, isUnassigned = false) => {
    if (isTotal) {
      return (
        <div className="border border-gray-200 bg-gray-50 px-4 py-3 text-center min-w-[70px]">
          <div className="text-xs text-gray-500 font-medium">Total</div>
          <div className="text-sm font-semibold text-gray-900">{days}d</div>
        </div>
      );
    }
    
    if (isUnassigned) {
      return (
        <div className="border border-gray-200 bg-gray-50 px-4 py-3 text-center min-w-[70px]">
          <div className="text-xs text-gray-400">NA</div>
          <div className="text-[10px] text-gray-400">(unassigned)</div>
          <div className="text-sm font-semibold text-gray-500">{days}d</div>
        </div>
      );
    }

    return (
      <div className="border border-gray-200 bg-white px-4 py-3 text-center min-w-[70px]">
        <div className="flex items-center justify-center gap-1">
          <span className="text-xs font-medium text-gray-700">{code}</span>
          <span className="text-base">{getFlagEmoji(code)}</span>
        </div>
        <div className="text-sm font-semibold text-gray-900">{days}d</div>
      </div>
    );
  };

  const renderRow = (label, data) => {
    const entries = Object.entries(data)
      .filter(([region]) => {
        if (view === 'us') return region === 'US';
        return region !== 'NA'; // Filter out NA for sorting, add back later
      })
      .sort((a, b) => b[1] - a[1]);
    
    const naEntry = data['NA'];
    const total = Object.values(data).reduce((sum, v) => sum + v, 0) - (naEntry || 0);
    
    if (entries.length === 0 && !naEntry) return null;

    return (
      <div className="flex items-stretch">
        {/* Label */}
        <div className="w-20 shrink-0 flex items-center justify-end pr-4 text-sm font-medium text-gray-600 text-right whitespace-pre-line">
          {label}
        </div>
        
        {/* Data cells */}
        <div className="flex flex-wrap gap-0">
          {entries.slice(0, 6).map(([region, days]) => (
            <div key={region}>
              {renderCell(region, days)}
            </div>
          ))}
          
          {/* Total */}
          {entries.length > 0 && renderCell(null, total, true)}
          
          {/* Unassigned */}
          {naEntry && naEntry > 0 && renderCell('NA', naEntry, false, true)}
        </div>
      </div>
    );
  };

  const rows = [
    { label: 'Last 183\ndays', data: calculations.last183 },
    { label: 'Last 365\ndays', data: calculations.last365 },
    { label: '2025', data: calculations.year2025 },
    { label: '2024', data: calculations.year2024 },
    { label: '2023', data: calculations.year2023 },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 overflow-x-auto">
      <div className="space-y-2 min-w-fit">
        {rows.map(({ label, data }) => {
          const row = renderRow(label, data);
          return row ? <div key={label}>{row}</div> : null;
        })}
      </div>
    </div>
  );
}