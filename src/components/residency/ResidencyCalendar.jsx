import React, { useMemo } from 'react';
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
                  continue;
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
    
    if (isUnassigned || code === 'Unknown') {
      return (
        <div className="border border-gray-200 bg-gray-50 px-4 py-3 text-center min-w-[70px]">
          <div className="text-xs text-gray-400">{code === 'Unknown' ? '??' : 'NA'}</div>
          <div className="text-[10px] text-gray-400">{code === 'Unknown' ? '(unknown)' : '(unassigned)'}</div>
          <div className="text-sm font-semibold text-gray-500">{days}d</div>
        </div>
      );
    }

    // Don't show flag for US states (when view is US)
    // We can infer it's a state if view is 'us' passed to parent, but renderCell doesn't know view.
    // However, we passed code which is stripped of "US-".
    // A simple heuristic: if we are in 'us' view mode (accessed from closure scope), don't show flag.
    const showFlag = view !== 'us';

    return (
      <div className="border border-gray-200 bg-white px-4 py-3 text-center min-w-[70px]">
        <div className="flex items-center justify-center gap-1">
          <span className="text-sm font-bold text-gray-800">{code}</span>
          {showFlag && <span className="text-base">{getFlagEmoji(code)}</span>}
        </div>
        <div className="text-sm font-semibold text-gray-900">{days}d</div>
      </div>
    );
  };

  const renderRow = (label, data) => {
    const entries = Object.entries(data)
      .filter(([region]) => {
        if (view === 'us') {
          return region.startsWith('US-');
        }
        return region !== 'NA' && !region.startsWith('US-'); // Filter out state entries in global view if any leaked (shouldn't happen due to view dependency)
      })
      .sort((a, b) => b[1] - a[1]);
    
    // Calculate total based on filtered entries (sum of displayed days)
    const total = entries.reduce((sum, [_, days]) => sum + days, 0);

    if (entries.length === 0) return null;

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
              {renderCell(region.startsWith('US-') ? region.replace('US-', '') : region, days)}
            </div>
          ))}
          
          {/* Total */}
          {entries.length > 0 && renderCell(null, total, true)}
        </div>
      </div>
    );
  };

  // Build rows dynamically based on available year data
  const rows = [
    { label: 'Last 183\ndays', data: calculations.last183 },
    { label: 'Last 365\ndays', data: calculations.last365 },
  ];
  
  // Add year rows dynamically
  const yearKeys = Object.keys(calculations)
    .filter(key => key.startsWith('year'))
    .sort((a, b) => parseInt(b.replace('year', '')) - parseInt(a.replace('year', '')));
  
  yearKeys.forEach(key => {
    const year = key.replace('year', '');
    rows.push({ label: year, data: calculations[key] });
  });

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