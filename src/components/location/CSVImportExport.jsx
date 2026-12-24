import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, Download, X, AlertTriangle, Check, Loader2, Search } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { waldo } from '@/api/waldoClient';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { placeCountry, t, tn } from '@/lib/i18n';

export default function CSVImportExport({ locations, onImport, isImporting }) {
  const [showPreview, setShowPreview] = useState(false);
  const [parsedData, setParsedData] = useState([]);
  const [parseError, setParseError] = useState(null);
  const [resolvingIndex, setResolvingIndex] = useState(null);
  const [resolutionOptions, setResolutionOptions] = useState([]);
  const [isResolving, setIsResolving] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const [matchProgress, setMatchProgress] = useState({ current: 0, total: 0 });
  const fileInputRef = useRef(null);

  const calculateDuration = (startDate, endDate) => {
    if (!startDate) return '';
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : new Date();
    const diffTime = Math.abs(end - start);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  };

  const exportToCSV = () => {
    const headers = ['Start Date', 'End Date', 'Duration', 'City', 'State', 'Country'];
    const rows = locations.map(loc => [
      loc.start_date,
      loc.end_date || '',
      calculateDuration(loc.start_date, loc.end_date),
      loc.city,
      loc.state_code || loc.state || '',
      loc.country
    ]);
    
    const csv = [headers, ...rows].map(row => 
      row.map(cell => `"${(cell || '').toString().replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-locations.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const performAutoMatch = async (initialData) => {
    setIsMatching(true);
    setMatchProgress({ current: 0, total: initialData.length });
    
    const matchedData = [...initialData];
    
    // Process in batches of 5 to avoid rate limiting
    const batchSize = 5;
    for (let i = 0; i < matchedData.length; i += batchSize) {
        const batch = matchedData.slice(i, i + batchSize);
        await Promise.all(batch.map(async (row, batchIdx) => {
            const globalIdx = i + batchIdx;
            try {
                const query = `${row.city}, ${row.state || ''} ${row.country}`.trim();
                const { data: res } = await waldo.functions.invoke('searchLocations', { query });
                const matches = res.locations || [];
                
                if (matches.length > 0) {
                    const bestMatch = matches[0];
                    matchedData[globalIdx] = {
                        ...row,
                        // Keep original for comparison
                        original: {
                            city: row.city,
                            state: row.state,
                            country: row.country
                        },
                        // Update with matched data
                        city: bestMatch.city,
                        state: bestMatch.state,
                        state_code: bestMatch.state_code,
                        country: bestMatch.country,
                        country_code: bestMatch.country_code,
                        coordinates: { lat: bestMatch.lat, lng: bestMatch.lng },
                        isMatched: true,
                        alternatives: matches
                    };
                } else {
                    matchedData[globalIdx] = { ...row, isMatched: false };
                }
            } catch (e) {
                console.error("Match failed for row", globalIdx, e);
                matchedData[globalIdx] = { ...row, isMatched: false };
            }
        }));
        setMatchProgress(prev => ({ ...prev, current: Math.min(i + batchSize, initialData.length) }));
    }
    
    setParsedData(matchedData);
    setIsMatching(false);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          setParseError(t('CSV file must have a header row and at least one data row'));
          return;
        }

        // Parse header to find column indices
        const header = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim());
        const startDateIdx = header.findIndex(h => h.includes('start'));
        const endDateIdx = header.findIndex(h => h.includes('end'));
        const durationIdx = header.findIndex(h => h.includes('duration'));
        const cityIdx = header.findIndex(h => h.includes('city'));
        const stateIdx = header.findIndex(h => h.includes('state'));
        const countryIdx = header.findIndex(h => h.includes('country'));

        if (startDateIdx === -1 || cityIdx === -1 || countryIdx === -1) {
          setParseError(t('CSV must have Start Date, City, and Country columns'));
          return;
        }

        const data = [];
        for (let i = 1; i < lines.length; i++) {
          const values = parseCSVLine(lines[i]);
          if (values.length < Math.max(startDateIdx, cityIdx, countryIdx) + 1) continue;

          const startDate = values[startDateIdx]?.trim();
          const city = values[cityIdx]?.trim();
          const state = stateIdx !== -1 ? values[stateIdx]?.trim() : null;
          const country = values[countryIdx]?.trim();

          if (!startDate || !city || !country) continue;

          // Calculate end date from duration if end date not provided
          let endDate = endDateIdx !== -1 ? formatDateForImport(values[endDateIdx]?.trim()) : null;
          if (!endDate && durationIdx !== -1) {
            const duration = parseInt(values[durationIdx]?.trim(), 10);
            if (!isNaN(duration) && duration > 0) {
              const start = new Date(formatDateForImport(startDate));
              start.setDate(start.getDate() + duration - 1);
              endDate = start.toISOString().split('T')[0];
            }
          }

          data.push({
            start_date: formatDateForImport(startDate),
            end_date: endDate,
            city,
            state,
            country,
          });
        }

        if (data.length === 0) {
          setParseError(t('No valid location data found in CSV'));
          return;
        }

        setParsedData(data);
        setParseError(null);
        setShowPreview(true);
        performAutoMatch(data); // Start matching immediately
      } catch (err) {
        setParseError(t('Failed to parse CSV file'));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const parseCSVLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current);
    return result;
  };

  const formatDateForImport = (dateStr) => {
    if (!dateStr) return null;
    
    // Try various date formats
    const date = new Date(dateStr);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
    
    // Try DD/MM/YYYY or MM/DD/YYYY
    const parts = dateStr.split(/[\/\-\.]/);
    if (parts.length === 3) {
      const [a, b, c] = parts.map(p => parseInt(p, 10));
      if (c > 1000) { // DD/MM/YYYY or MM/DD/YYYY
        if (a > 12) return `${c}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`;
        return `${c}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`;
      }
    }
    
    return dateStr;
  };

  const handleImport = async () => {
    await onImport(parsedData);
    setShowPreview(false);
    setParsedData([]);
    setResolvingIndex(null);
    setResolutionOptions([]);
  };

  const handleResolve = async (index, loc) => {
    if (resolvingIndex === index) {
        setResolvingIndex(null);
        return;
    }
    setResolvingIndex(index);
    setIsResolving(true);
    setResolutionOptions([]);
    
    try {
      const query = `${loc.city}, ${loc.country}`;
      const { data } = await waldo.functions.invoke('searchLocations', { query });
      setResolutionOptions(data.locations || []);
    } catch (error) {
      console.error("Failed to resolve location", error);
    } finally {
      setIsResolving(false);
    }
  };

  const applyResolution = (index, suggestion) => {
    const newData = [...parsedData];
    newData[index] = {
        ...newData[index],
        city: suggestion.city,
        state: suggestion.state,
        state_code: suggestion.state_code,
        country: suggestion.country,
        country_code: suggestion.country_code,
        coordinates: { lat: suggestion.lat, lng: suggestion.lng }
    };
    setParsedData(newData);
    setResolvingIndex(null);
    setResolutionOptions([]);
  };

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        accept=".csv"
        onChange={handleFileSelect}
        className="hidden"
      />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="h-10 w-10 rounded-full">
            <FileSpreadsheet className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4 me-2" />
            {t('Import CSV')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={exportToCSV}>
            <Download className="h-4 w-4 me-2" />
            {t('Export CSV')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl max-h-[80dvh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{t('Import Locations')}</DialogTitle>
          </DialogHeader>
          
          {parseError ? (
            <div className="text-red-500 text-sm">{parseError}</div>
          ) : (
            <>
              <div className="flex justify-between items-center">
                <p className="text-sm text-gray-500">
                  {tn(parsedData.length, 'Found {n} location to import:', 'Found {n} locations to import:')}
                </p>
                {isMatching && (
                  <div className="flex items-center gap-2 text-xs text-blue-600">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    {t('Matching {current}/{total}...', { current: matchProgress.current, total: matchProgress.total })}
                  </div>
                )}
              </div>
              
              <div className="flex-1 overflow-auto border rounded-lg mt-2">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-start font-medium text-gray-600">{t('Dates')}</th>
                      <th className="px-3 py-2 text-start font-medium text-gray-600">{t('Location')}</th>
                      <th className="px-3 py-2 text-start font-medium text-gray-600">{t('Match Status')}</th>
                      <th className="px-3 py-2 text-end font-medium text-gray-600">{t('Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {parsedData.map((loc, idx) => {
                      const isResolvingThis = resolvingIndex === idx;
                      const hasMatch = loc.isMatched;

                      return (
                        <React.Fragment key={idx}>
                          <tr className={!hasMatch ? "bg-yellow-50/30" : ""}>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div>{loc.start_date}</div>
                              <div className="text-xs text-gray-400">{loc.end_date || t('Ongoing')}</div>
                            </td>
                            <td className="px-3 py-2">
                                <div className="font-medium">
                                    {loc.city}
                                    {loc.state_code ? `, ${loc.state_code}` : (loc.state ? `, ${loc.state}` : '')}
                                </div>
                                <div className="text-xs text-gray-500">{placeCountry(loc)}</div>
                                {loc.original && (
                                    <div className="text-[10px] text-gray-400 mt-1">
                                        {t('Original: {city}, {country}', { city: loc.original.city, country: loc.original.country })}
                                    </div>
                                )}
                            </td>
                            <td className="px-3 py-2">
                                {hasMatch ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                                        <Check className="w-3 h-3 me-1" />
                                        {t('Verified')}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                                        {t('Review')}
                                    </span>
                                )}
                            </td>
                            <td className="px-3 py-2 text-end">
                                <Button 
                                    variant="ghost" 
                                    size="sm"
                                    className="h-7 px-2"
                                    onClick={() => handleResolve(idx, loc)}
                                >
                                    {isResolvingThis ? <X className="w-4 h-4" /> : <Search className="w-4 h-4 text-gray-400" />}
                                </Button>
                            </td>
                          </tr>
                          {isResolvingThis && (
                            <tr>
                                <td colSpan={4} className="px-3 py-2 bg-gray-50 border-b">
                                    <div className="space-y-2">
                                        <div className="text-xs font-medium text-gray-500">{t('Select the correct location:')}</div>
                                        {isResolving ? (
                                            <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                {t('Searching...')}
                                            </div>
                                        ) : resolutionOptions.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {resolutionOptions.map((opt, i) => (
                                                    <button
                                                        key={i}
                                                        onClick={() => applyResolution(idx, opt)}
                                                        className="flex flex-col items-start p-2 text-start bg-surface border rounded hover:bg-blue-50 hover:border-blue-200 transition-colors"
                                                    >
                                                        <div className="font-medium text-sm">
                                                            {opt.city}
                                                            {opt.state_code ? `, ${opt.state_code}` : (opt.state ? `, ${opt.state}` : '')}
                                                        </div>
                                                        <div className="text-xs text-gray-500">{placeCountry(opt)}</div>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-sm text-gray-500 py-2">{t('No suggestions found.')}</div>
                                        )}
                                    </div>
                                </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowPreview(false)}>
                  {t('Cancel')}
                </Button>
                <Button 
                  onClick={handleImport}
                  disabled={isImporting || isMatching}
                  className="bg-brand hover:bg-brand-dark"
                >
                  {isImporting ? t('Importing...') : tn(parsedData.length, 'Import {n} Location', 'Import {n} Locations')}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}