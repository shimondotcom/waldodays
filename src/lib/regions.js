// Which country (or US state) a logged place counts toward, for the day counts
// and the residency rules. Shared by the Days page (daysSummary.js) and residencyRules.js.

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

// Get region code from country name or code
export const getRegionCode = (country, countryCode) => {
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

// The region a logged place counts toward: a country code, or 'US-XX' in the US view.
export const regionFor = (loc, view) => {
  // Hardfix for Zefat/Safed incorrectly appearing as US in some datasets
  if (loc.city && (loc.city.toLowerCase().includes('zefat') || loc.city.toLowerCase().includes('safed'))) {
    return 'IL';
  }

  const region = getRegionCode(loc.country, loc.country_code);
  if (view !== 'us' || region !== 'US') return region;

  if (loc.state_code) return `US-${loc.state_code}`;
  if (loc.state) return `US-${loc.state}`;

  // Try to infer from city
  const normalizedCity = loc.city?.toLowerCase()?.trim();
  let foundState = null;
  if (normalizedCity) {
    // 1. Common city mapping (exact match)
    foundState = CITY_TO_STATE[normalizedCity] || null;

    // 2. A state code or name inside the city string (e.g. "Cambridge, VT")
    if (!foundState) {
      const parts = normalizedCity.split(/[,\s]+/);
      const lastPart = parts[parts.length - 1].toUpperCase();
      if (lastPart.length === 2 && Object.values(STATE_NAMES).includes(lastPart)) {
        foundState = lastPart;
      } else {
        for (const [name, code] of Object.entries(STATE_NAMES)) {
          if (normalizedCity.includes(name)) {
            foundState = code;
            break;
          }
        }
      }
    }
  }
  return foundState ? `US-${foundState}` : 'US-Unknown';
};

