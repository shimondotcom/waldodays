import React, { useMemo, useState } from 'react';
import { assignDays, addDays, localToday } from '@/lib/dayAssignments';
import { regionFor } from '@/lib/regions';

// Primary color derived from each country's flag
const COUNTRY_COLORS = {
  US: '#B22234', // red stripes
  GB: '#C8102E', // red cross
  DE: '#000000', // black
  FR: '#002395', // blue
  IT: '#009246', // green
  ES: '#AA151B', // red
  PT: '#006600', // green
  GR: '#0D5EAF', // blue
  NL: '#AE1C28', // red
  BE: '#000000', // black
  CH: '#FF0000', // red
  AT: '#ED2939', // red
  SE: '#006AA7', // blue
  NO: '#EF2B2D', // red
  DK: '#C60C30', // red
  FI: '#003580', // blue
  IE: '#169B62', // green
  PL: '#DC143C', // red
  CZ: '#D7141A', // red
  HU: '#CE2939', // red
  RO: '#002B7F', // blue
  HR: '#FF0000', // red
  UA: '#005BBB', // blue
  RU: '#003DA5', // blue
  SK: '#0B4EA2', // blue
  SI: '#003DA5', // blue
  BG: '#00966E', // green
  RS: '#C6363C', // red
  ME: '#D4AF37', // gold
  AL: '#E41E20', // red
  MK: '#CE2028', // red
  BA: '#002395', // blue
  IS: '#003897', // blue
  LU: '#EF3340', // red
  MT: '#CF142B', // red
  CY: '#4E3629', // brown (olive branch)
  EE: '#0072CE', // blue
  LV: '#9E3039', // dark red
  LT: '#FDB913', // yellow
  IL: '#0038B8', // blue
  TR: '#E30A17', // red
  AE: '#00732F', // green
  SA: '#006C35', // green
  QA: '#8D1B3D', // maroon
  KW: '#007A3D', // green
  BH: '#CE1126', // red
  OM: '#DB161B', // red
  JO: '#007A3D', // green
  LB: '#00A651', // green
  EG: '#CE1126', // red
  MA: '#C1272D', // red
  ZA: '#007A4D', // green
  KE: '#006600', // green
  NG: '#008751', // green
  GH: '#006B3F', // green
  ET: '#078930', // green
  TZ: '#1EB53A', // green
  JP: '#BC002D', // red
  CN: '#DE2910', // red
  KR: '#CD2E3A', // red
  TH: '#A51931', // red
  VN: '#DA251D', // red
  IN: '#FF9933', // orange
  SG: '#EF3340', // red
  MY: '#CC0001', // red
  PH: '#0038A8', // blue
  ID: '#CE1126', // red
  AU: '#00008B', // navy
  NZ: '#00247D', // navy
  CA: '#FF0000', // red
  MX: '#006847', // green
  BR: '#009C3B', // green
  AR: '#74ACDF', // light blue
  CL: '#D52B1E', // red
  CO: '#FCD116', // yellow
  PE: '#D91023', // red
  UY: '#5BA4CF', // blue
  PY: '#D52B1E', // red
  BO: '#D52B1E', // red
  EC: '#FFD100', // yellow
  VE: '#CF142B', // red
  GT: '#4997D0', // blue
  HN: '#0073CF', // blue
  SV: '#0F47AF', // blue
  NI: '#3E6EB4', // blue
  CR: '#002B7F', // blue
  PA: '#003087', // blue
  CU: '#002A8F', // blue
  DO: '#002D62', // blue
  JM: '#000000', // black
  BS: '#00778B', // teal
  PR: '#ED0C13', // red
  HK: '#DE2910', // red
  TW: '#FE0000', // red
  MO: '#3D9970', // green
};

const getCountryColor = (code) => COUNTRY_COLORS[code] || '#6B7280';

// Country code to flag emoji
const getFlagEmoji = (countryCode) => {
  if (!countryCode || countryCode.length !== 2) return '🏳️';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt());
  return String.fromCodePoint(...codePoints);
};

export default function ResidencyCalendar({ locations, view = 'global' }) {
  const calculations = useMemo(() => {
    if (!locations || locations.length === 0) return null;

    const today = localToday();
    // Days with no trip count where you last were (see dayAssignments.js).
    const days = assignDays(locations, today);

    const countDaysInInterval = (intervalStart, intervalEnd) => {
      const counts = {};
      let assumed = 0;
      let assigned = 0;
      for (let d = intervalStart; d <= intervalEnd; d = addDays(d, 1)) {
        const day = days.get(d);
        if (!day) continue;
        const region = regionFor(day.loc, view);
        counts[region] = (counts[region] || 0) + 1;
        assigned++;
        if (day.assumed) assumed++;
      }

      const totalDays = Math.round((Date.parse(intervalEnd) - Date.parse(intervalStart)) / 86400000) + 1;
      const unassigned = totalDays - assigned;
      if (unassigned > 0) counts['NA'] = unassigned;

      return { counts, assumed };
    };

    const countByYear = (year) => {
      const end = `${year}-12-31` < today ? `${year}-12-31` : today;
      return countDaysInInterval(`${year}-01-01`, end);
    };

    // Find the earliest year from location data
    const years = locations.map(loc => new Date(loc.start_date).getFullYear()).filter(y => !Number.isNaN(y));
    const minYear = Math.min(...years);
    const currentYear = Number(today.slice(0, 4));

    // Generate year data for all years from earliest to current
    const yearData = {};
    for (let year = currentYear; year >= minYear; year--) {
      yearData[`year${year}`] = countByYear(year);
    }

    return {
      last183: countDaysInInterval(addDays(today, -183), today),
      last365: countDaysInInterval(addDays(today, -365), today),
      ...yearData,
    };
  }, [locations, view]);

  // Build tab list dynamically
  const tabs = useMemo(() => {
    if (!calculations) return [];
    const t = [
      { key: 'last183', label: 'Last 183 days' },
      { key: 'last365', label: 'Last 365 days' },
    ];
    const yearKeys = Object.keys(calculations)
      .filter(k => k.startsWith('year'))
      .sort((a, b) => parseInt(b.replace('year', '')) - parseInt(a.replace('year', '')));
    yearKeys.forEach(k => t.push({ key: k, label: k.replace('year', '') }));
    return t;
  }, [calculations]);

  const [activeTab, setActiveTab] = useState('last183');

  if (!calculations) {
    return (
      <div className="bg-surface rounded-xl border border-gray-100 p-12 text-center">
        <p className="text-gray-500">No location data yet.</p>
        <p className="text-gray-400 text-sm mt-1">Add locations to see your footprint.</p>
      </div>
    );
  }

  const { counts: activeData = {}, assumed: assumedDays = 0 } = calculations[activeTab] || {};

  const entries = Object.entries(activeData)
    .filter(([region]) => {
      if (view === 'us') return region.startsWith('US-') || region === 'NA';
      return !region.startsWith('US-');
    })
    .sort((a, b) => b[1] - a[1]);

  const totalDays = entries.reduce((sum, [, days]) => sum + days, 0);

  const threshold = activeTab === 'last183' ? 183 : activeTab === 'last365' ? 365 : null;

  return (
    <div className="bg-surface rounded-xl border border-gray-100 p-4 md:p-6 max-w-xl mx-auto">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-brand text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Rows */}
      {entries.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-4">No data for this period.</p>
      ) : (
        <div className="space-y-4">
          {entries.map(([region, days]) => {
            const isNA = region === 'NA';
            const displayCode = isNA ? 'Unaccounted' : region.startsWith('US-') ? region.replace('US-', '') : region;
            const flag = !isNA && view !== 'us' ? getFlagEmoji(displayCode) : null;
            const pct = totalDays > 0 ? Math.round((days / totalDays) * 100) : 0;

            return (
              <div key={region}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-gray-700 flex items-center gap-1.5">
                    {flag && <span>{flag}</span>}
                    <span className={`font-medium ${isNA ? 'text-gray-400' : ''}`}>{displayCode}</span>
                  </span>
                  <span className="text-xs font-semibold text-gray-600">{days} days</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: isNA ? '#D1D5DB' : getCountryColor(displayCode),
                    }}
                  />
                </div>
              </div>
            );
          })}

          <div className="pt-3 border-t border-gray-100 flex justify-between text-xs text-gray-400">
            <span>
              {totalDays} days tracked
              {assumedDays > 0 && (
                <span title="Days with no trip logged count where you last were.">
                  {' '}· {assumedDays} assumed
                </span>
              )}
            </span>
            {threshold && totalDays < threshold && <span>{threshold - totalDays} days remaining in window</span>}
          </div>
        </div>
      )}
    </div>
  );
}