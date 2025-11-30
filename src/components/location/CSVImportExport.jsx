import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, Download, X, AlertTriangle, Check, Loader2, Search } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { base44 } from '@/api/base44Client';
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

export default function CSVImportExport({ locations, onImport, isImporting }) {
  const [showPreview, setShowPreview] = useState(false);
  const [parsedData, setParsedData] = useState([]);
  const [parseError, setParseError] = useState(null);
  const [resolvingIndex, setResolvingIndex] = useState(null);
  const [resolutionOptions, setResolutionOptions] = useState([]);
  const [isResolving, setIsResolving] = useState(false);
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

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          setParseError('CSV file must have a header row and at least one data row');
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
          setParseError('CSV must have Start Date, City, and Country columns');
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
          setParseError('No valid location data found in CSV');
          return;
        }

        setParsedData(data);
        setParseError(null);
        setShowPreview(true);
      } catch (err) {
        setParseError('Failed to parse CSV file');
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
      const { data } = await base44.functions.invoke('searchLocations', { query });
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
          <Button variant="outline" size="icon" className="h-9 w-9">
            <FileSpreadsheet className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </DropdownMenuItem>
          <DropdownMenuItem onClick={exportToCSV}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Import Locations</DialogTitle>
          </DialogHeader>
          
          {parseError ? (
            <div className="text-red-500 text-sm">{parseError}</div>
          ) : (
            <>
              <p className="text-sm text-gray-500">
                Found {parsedData.length} location{parsedData.length !== 1 ? 's' : ''} to import:
              </p>
              
              <div className="flex-1 overflow-auto border rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-600">Start</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600">End</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600">City</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600">State</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-600">Country</th>
                      <th className="px-3 py-2 text-right font-medium text-gray-600">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {parsedData.map((loc, idx) => {
                      const isMissingState = !loc.state && (loc.country === 'United States' || loc.country === 'US' || loc.country_code === 'US');
                      const isResolvingThis = resolvingIndex === idx;

                      return (
                        <React.Fragment key={idx}>
                          <tr className={isMissingState ? "bg-yellow-50/50" : ""}>
                            <td className="px-3 py-2">{loc.start_date}</td>
                            <td className="px-3 py-2">{loc.end_date || '-'}</td>
                            <td className="px-3 py-2 font-medium">{loc.city}</td>
                            <td className="px-3 py-2">
                                {loc.state ? (
                                    <span className="text-gray-900">{loc.state}</span>
                                ) : (
                                    isMissingState && (
                                        <span className="flex items-center text-yellow-600 text-xs">
                                            <AlertTriangle className="w-3 h-3 mr-1" />
                                            Missing
                                        </span>
                                    )
                                )}
                            </td>
                            <td className="px-3 py-2">{loc.country}</td>
                            <td className="px-3 py-2 text-right">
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
                                <td colSpan={6} className="px-3 py-2 bg-gray-50 border-b">
                                    <div className="space-y-2">
                                        <div className="text-xs font-medium text-gray-500">Select the correct location:</div>
                                        {isResolving ? (
                                            <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Searching...
                                            </div>
                                        ) : resolutionOptions.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {resolutionOptions.map((opt, i) => (
                                                    <button
                                                        key={i}
                                                        onClick={() => applyResolution(idx, opt)}
                                                        className="flex flex-col items-start p-2 text-left bg-white border rounded hover:bg-blue-50 hover:border-blue-200 transition-colors"
                                                    >
                                                        <div className="font-medium text-sm">
                                                            {opt.city}
                                                            {opt.state_code ? `, ${opt.state_code}` : (opt.state ? `, ${opt.state}` : '')}
                                                        </div>
                                                        <div className="text-xs text-gray-500">{opt.country}</div>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-sm text-gray-500 py-2">No suggestions found.</div>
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
                  Cancel
                </Button>
                <Button 
                  onClick={handleImport}
                  disabled={isImporting}
                  className="bg-[#E53935] hover:bg-[#D32F2F]"
                >
                  {isImporting ? 'Importing...' : `Import ${parsedData.length} Location${parsedData.length !== 1 ? 's' : ''}`}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}