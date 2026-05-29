import React, { useMemo, useState } from 'react';
import { parseISO, differenceInDays, subDays, startOfYear, endOfYear, isWithinInterval, eachDayOfInterval } from 'date-fns';

// Country name to ISO 2-letter code mapping
const COUNTRY_TO_CODE = {
  'united states': 'US',
  'usa': 'US',
  'us': 'US',
  'israel': 'IL',
  'germany': 'DE',
  'poland': 'PL',
  'portugal': 'PT',
  'spain': 'ES',
  'france': 'FR',
  'italy': 'IT',
  'united kingdom': 'GB',
  'uk': 'GB',
  'england': 'GB',
  'netherlands': 'NL',
  'belgium': 'BE',
  'switzerland': 'CH',
  'austria': 'AT',
  'greece': 'GR',
  'turkey': 'TR',
  'mexico': 'MX',
  'canada': 'CA',
  'brazil': 'BR',
  'argentina': 'AR',
  'colombia': 'CO',
  'chile': 'CL',
  'peru': 'PE',
  'australia': 'AU',
  'new zealand': 'NZ',
  'japan': 'JP',
  'china': 'CN',
  'south korea': 'KR',
  'korea': 'KR',
  'thailand': 'TH',
  'vietnam': 'VN',
  'india': 'IN',
  'singapore': 'SG',
  'indonesia': 'ID',
  'malaysia': 'MY',
  'philippines': 'PH',
  'united arab emirates': 'AE',
  'uae': 'AE',
  'dubai': 'AE',
  'south africa': 'ZA',
  'egypt': 'EG',
  'morocco': 'MA',
  'sweden': 'SE',
  'norway': 'NO',
  'denmark': 'DK',
  'finland': 'FI',
  'ireland': 'IE',
  'czech republic': 'CZ',
  'czechia': 'CZ',
  'hungary': 'HU',
  'romania': 'RO',
  'croatia': 'HR',
  'ukraine': 'UA',
  'russia': 'RU',
  'costa rica': 'CR',
  'panama': 'PA',
  'puerto rico': 'PR',
  'jamaica': 'JM',
  'bahamas': 'BS',
  'dominican republic': 'DO',
  'cuba': 'CU',
  'iceland': 'IS',
  'luxembourg': 'LU',
  'malta': 'MT',
  'cyprus': 'CY',
  'estonia': 'EE',
  'latvia': 'LV',
  'lithuania': 'LT',
  'slovakia': 'SK',
  'slovenia': 'SI',
  'bulgaria': 'BG',
  'serbia': 'RS',
  'montenegro': 'ME',
  'albania': 'AL',
  'north macedonia': 'MK',
  'macedonia': 'MK',
  'bosnia': 'BA',
  'bosnia and herzegovina': 'BA',
  'taiwan': 'TW',
  'hong kong': 'HK',
  'macao': 'MO',
  'qatar': 'QA',
  'saudi arabia': 'SA',
  'bahrain': 'BH',
  'kuwait': 'KW',
  'oman': 'OM',
  'jordan': 'JO',
  'lebanon': 'LB',
  'kenya': 'KE',
  'nigeria': 'NG',
  'ghana': 'GH',
  'tanzania': 'TZ',
  'ethiopia': 'ET',
  'uruguay': 'UY',
  'paraguay': 'PY',
  'bolivia': 'BO',
  'ecuador': 'EC',
  'venezuela': 'VE',
  'guatemala': 'GT',
  'honduras': 'HN',
  'el salvador': 'SV',
  'nicaragua': 'NI',
  'belize': 'BZ',
};

// State Name/Code mapping
const STATE_NAMES = {
  'alabama': 'AL', 'alaska': 'AK', 'arizona': 'AZ', 'arkansas': 'AR', 'california': 'CA',
  'colorado': 'CO', 'connecticut': 'CT', 'delaware': 'DE', 'florida': 'FL', 'georgia': 'GA',
  'hawaii': 'HI', 'idaho': 'ID', 'illinois': 'IL', 'indiana': 'IN', 'iowa': 'IA',
  'kansas': 'KS', 'kentucky': 'KY', 'louisiana': 'LA', 'maine': 'ME', 'maryland': 'MD',
  'massachusetts': 'MA', 'michigan': 'MI', 'minnesota': 'MN', 'mississippi': 'MS', 'missouri': 'MO',
  'montana': 'MT', 'nebraska': 'NE', 'nevada': 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', 'ohio': 'OH',
  'oklahoma': 'OK', 'oregon': 'OR', 'pennsylvania': 'PA', 'rhode island': 'RI', 'south carolina': 'SC',
  'south dakota': 'SD', 'tennessee': 'TN', 'texas': 'TX', 'utah': 'UT', 'vermont': 'VT',
  'virginia': 'VA', 'washington': 'WA', 'west virginia': 'WV', 'wisconsin': 'WI', 'wyoming': 'WY',
  'district of columbia': 'DC', 'dc': 'DC'
};

// US City/State to State Code fallback for legacy data
const CITY_TO_STATE = {
  'new york': 'NY', 'nyc': 'NY', 'new york city': 'NY', 'brooklyn': 'NY', 'manhattan': 'NY',
  'los angeles': 'CA', 'la': 'CA', 'san francisco': 'CA', 'sf': 'CA', 'san diego': 'CA', 'san jose': 'CA', 'sacramento': 'CA', 'oakland': 'CA', 'palo alto': 'CA', 'mountain view': 'CA', 'santa monica': 'CA', 'venice': 'CA',
  'austin': 'TX', 'houston': 'TX', 'dallas': 'TX', 'san antonio': 'TX', 'el paso': 'TX',
  'chicago': 'IL',
  'miami': 'FL', 'orlando': 'FL', 'tampa': 'FL', 'jacksonville': 'FL', 'fort lauderdale': 'FL',
  'las vegas': 'NV', 'reno': 'NV',
  'seattle': 'WA', 'redmond': 'WA',
  'boston': 'MA', 'cambridge': 'MA',
  'denver': 'CO', 'boulder': 'CO', 'aspen': 'CO',
  'atlanta': 'GA',
  'vermont': 'VT', 'burlington': 'VT', 'stowe': 'VT',
  'south dakota': 'SD', 'sioux falls': 'SD', 'rapid city': 'SD',
  'north dakota': 'ND',
  'washington dc': 'DC', 'dc': 'DC', 'washington': 'DC',
  'philadelphia': 'PA', 'pittsburgh': 'PA',
  'phoenix': 'AZ', 'scottsdale': 'AZ', 'tucson': 'AZ',
  'portland': 'OR',
  'nashville': 'TN', 'memphis': 'TN',
  'new orleans': 'LA',
  'hawaii': 'HI', 'honolulu': 'HI', 'maui': 'HI',
  'alaska': 'AK', 'anchorage': 'AK',
  'utah': 'UT', 'salt lake city': 'UT', 'park city': 'UT',
  'minnesota': 'MN', 'minneapolis': 'MN',
  'michigan': 'MI', 'detroit': 'MI',
  'wisconsin': 'WI', 'milwaukee': 'WI',
  'ohio': 'OH', 'columbus': 'OH', 'cleveland': 'OH', 'cincinnati': 'OH',
  'north carolina': 'NC', 'charlotte': 'NC', 'raleigh': 'NC',
  'south carolina': 'SC', 'charleston': 'SC',
  'virginia': 'VA', 'richmond': 'VA',
};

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

// Get region code from country name or code
const getRegionCode = (country, countryCode) => {
  // If country_code is provided, use it
  if (countryCode && countryCode.length === 2) {
    return countryCode.toUpperCase();
  }
  
  // Look up country name in mapping
  const normalizedCountry = country?.toLowerCase()?.trim();
  if (normalizedCountry && COUNTRY_TO_CODE[normalizedCountry]) {
    return COUNTRY_TO_CODE[normalizedCountry];
  }
  
  return 'NA';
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
      
      // Track each day only once - use a Map with date string as key
      const dayToRegion = new Map();
      
      // Sort locations by start_date descending so more recent entries take precedence
      const sortedLocations = [...locations].sort((a, b) => 
        new Date(b.start_date) - new Date(a.start_date)
      );
      
      sortedLocations.forEach(loc => {
        const days = expandDays(loc.start_date, loc.end_date);
        days.forEach(day => {
          if (isWithinInterval(day, { start: intervalStart, end: intervalEnd })) {
            const dateKey = day.toISOString().split('T')[0];
            // Only assign if not already assigned (first come = most recent wins)
            if (!dayToRegion.has(dateKey)) {
              // Hardfix for Zefat/Safed incorrectly appearing as US in some datasets
              if (loc.city && (loc.city.toLowerCase().includes('zefat') || loc.city.toLowerCase().includes('safed'))) {
                  dayToRegion.set(dateKey, 'IL');
                  return;
              }

              let region = getRegionCode(loc.country, loc.country_code);
              
              if (view === 'us' && region === 'US') {
                if (loc.state_code) {
                  region = `US-${loc.state_code}`;
                } else if (loc.state) {
                   // Try to map full state name to code if possible, or just use name
                   // Simple heuristic: if length is 2, assume code.
                   region = `US-${loc.state.length === 2 ? loc.state : loc.state}`; 
                } else {
                   // Try to infer from city
                   const normalizedCity = loc.city?.toLowerCase()?.trim();
                   let foundState = null;

                   if (normalizedCity) {
                     // 1. Check common city mapping first (exact match)
                     if (CITY_TO_STATE[normalizedCity]) {
                       foundState = CITY_TO_STATE[normalizedCity];
                     }
                     
                     // 2. If not found, check if city string contains state name or code (e.g. "Cambridge, VT")
                     if (!foundState) {
                       // Check for state codes at the end (e.g. "City, VT" or "City VT")
                       // Sort by length to match longer state names first if needed, but here we check 2-char codes
                       const parts = normalizedCity.split(/[,\s]+/);
                       const lastPart = parts[parts.length - 1].toUpperCase();
                       // Check if last part is a valid 2-letter state code
                       if (lastPart.length === 2 && Object.values(STATE_NAMES).includes(lastPart)) {
                         foundState = lastPart;
                       } else {
                         // Check for full state names in the string
                         for (const [name, code] of Object.entries(STATE_NAMES)) {
                           if (normalizedCity.includes(name)) {
                             foundState = code;
                             break;
                           }
                         }
                       }
                     }
                   }

                   if (foundState) {
                       region = `US-${foundState}`;
                   } else {
                       region = `US-Unknown`;
                   }
                }
              }
              
              dayToRegion.set(dateKey, region);
            }
          }
        });
      });
      
      // Count days per region
      dayToRegion.forEach((region) => {
        counts[region] = (counts[region] || 0) + 1;
      });
      
      // Calculate unassigned days
      const assignedDays = dayToRegion.size;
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

    // Find the earliest year from location data
    const years = locations.map(loc => new Date(loc.start_date).getFullYear());
    const minYear = Math.min(...years);
    const currentYear = today.getFullYear();
    
    // Generate year data for all years from earliest to current
    const yearData = {};
    for (let year = currentYear; year >= minYear; year--) {
      yearData[`year${year}`] = countByYear(year);
    }

    return {
      last183: countDaysInInterval(last183Start, today),
      last365: countDaysInInterval(last365Start, today),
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
      <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
        <p className="text-gray-500">No location data yet.</p>
        <p className="text-gray-400 text-sm mt-1">Add locations to track your residency status.</p>
      </div>
    );
  }

  const activeData = calculations[activeTab] || {};

  const entries = Object.entries(activeData)
    .filter(([region]) => {
      if (view === 'us') return region.startsWith('US-');
      return region !== 'NA' && !region.startsWith('US-');
    })
    .sort((a, b) => b[1] - a[1]);

  const totalDays = entries.reduce((sum, [, days]) => sum + days, 0);

  // Threshold for warning: 183-day window → warn at 130+, 365-day → warn at 270+
  const threshold = activeTab === 'last183' ? 183 : activeTab === 'last365' ? 365 : null;

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 md:p-6 max-w-xl mx-auto">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-[#E53935] text-white'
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
            const displayCode = region.startsWith('US-') ? region.replace('US-', '') : region;
            const flag = view !== 'us' ? getFlagEmoji(displayCode) : null;
            const pct = totalDays > 0 ? Math.round((days / totalDays) * 100) : 0;
            const isNearLimit = threshold && days >= Math.round(threshold * 0.7);

            return (
              <div key={region}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-gray-700 flex items-center gap-1.5">
                    {flag && <span>{flag}</span>}
                    <span className="font-medium">{displayCode}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    {isNearLimit && (
                      <span className="text-xs text-amber-500 font-medium">⚠️ approaching limit</span>
                    )}
                    <span className="text-xs font-semibold text-gray-600">{days} days</span>
                  </div>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: isNearLimit ? '#F59E0B' : getCountryColor(displayCode),
                    }}
                  />
                </div>
              </div>
            );
          })}

          <div className="pt-3 border-t border-gray-100 flex justify-between text-xs text-gray-400">
            <span>{totalDays} days tracked</span>
            {threshold && <span>{threshold - totalDays > 0 ? `${threshold - totalDays} days remaining in window` : 'Window full'}</span>}
          </div>
        </div>
      )}
    </div>
  );
}