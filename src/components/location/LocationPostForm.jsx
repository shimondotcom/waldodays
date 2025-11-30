import React, { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Calendar as CalendarIcon, MapPin, Image as ImageIcon, Loader2, X } from "lucide-react";
import { base44 } from '@/api/base44Client';
import { cn } from "@/lib/utils";

export default function LocationPostForm({ onSubmit, isLoading }) {
  const [location, setLocation] = useState('');
  const [selectedSuggestion, setSelectedSuggestion] = useState(null);
  const [dateRange, setDateRange] = useState({ from: new Date(), to: undefined });
  const [showCalendar, setShowCalendar] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [imageUrl, setImageUrl] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target) &&
          inputRef.current && !inputRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const searchLocations = async () => {
      if (location.length < 2) {
        setSuggestions([]);
        return;
      }
      
      setIsSearching(true);
      try {
        const { data } = await base44.functions.invoke('searchLocations', { query: location });
        setSuggestions(data.locations || []);
      } catch (error) {
        console.error("Location search failed", error);
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    };

    const debounce = setTimeout(searchLocations, 300);
    return () => clearTimeout(debounce);
  }, [location]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setImageUrl(file_url);
    } catch (error) {
      console.error("Upload failed", error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSelectSuggestion = (suggestion) => {
    let displayLoc = `${suggestion.city}, `;
    if (suggestion.country_code === 'US' || suggestion.country === 'United States') {
        if (suggestion.state_code) displayLoc += `${suggestion.state_code}, `;
        else if (suggestion.state) displayLoc += `${suggestion.state}, `;
    } else {
        if (suggestion.state) displayLoc += `${suggestion.state}, `;
    }
    displayLoc += suggestion.country;

    setLocation(displayLoc);
    setSelectedSuggestion(suggestion);
    setShowSuggestions(false);
  };

  const handleSubmit = () => {
    if (!location.trim() || !dateRange.from || !dateRange.to) return;

    let city = '';
    let country = '';
    let state = null;
    let state_code = null;
    let country_code = null;
    let coordinates = null;

    if (selectedSuggestion) {
      city = selectedSuggestion.city;
      country = selectedSuggestion.country;
      state = selectedSuggestion.state;
      state_code = selectedSuggestion.state_code;
      country_code = selectedSuggestion.country_code;
      coordinates = {
        lat: selectedSuggestion.lat,
        lng: selectedSuggestion.lng
      };
    } else {
      // Manual entry fallback
      const parts = location.split(',').map(p => p.trim());
      city = parts[0] || '';

      if (parts.length >= 3) {
        // Assume City, State, Country
        country = parts[parts.length - 1];
        state = parts[1];
        // Simple heuristic for state code if user typed it
        if (state && state.length === 2) {
          state_code = state.toUpperCase();
        }
      } else if (parts.length === 2) {
        country = parts[1];
      } else {
        country = parts[0];
      }
    }

    onSubmit({
      city,
      country,
      state,
      state_code,
      country_code,
      coordinates,
      start_date: format(dateRange.from, 'yyyy-MM-dd'),
      end_date: dateRange.to ? format(dateRange.to, 'yyyy-MM-dd') : format(dateRange.from, 'yyyy-MM-dd'),
      image_url: imageUrl
    });

    setLocation('');
    setImageUrl(null);
    setSelectedSuggestion(null);
    setDateRange({ from: new Date(), to: undefined });
  };

  return (
    <div className="flex items-center gap-2 justify-center">
      <div className="relative">
        <Input
          ref={inputRef}
          placeholder="Where are you?"
          value={location}
          onChange={(e) => {
            setLocation(e.target.value);
            setSelectedSuggestion(null);
            setShowSuggestions(true);
          }}
          onFocus={() => location.length >= 2 && setShowSuggestions(true)}
          className="w-48 md:w-64 bg-white border-gray-200 rounded-full px-4 h-10"
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        />
        
        {showSuggestions && suggestions.length > 0 && (
          <div 
            ref={suggestionsRef}
            className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden"
          >
            {suggestions.map((suggestion, idx) => (
              <button
                key={idx}
                onClick={() => handleSelectSuggestion(suggestion)}
                className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 text-left text-sm transition-colors"
              >
                <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <span className="text-gray-900">
                  {suggestion.city}
                  {suggestion.state_code ? `, ${suggestion.state_code}` : (suggestion.state ? `, ${suggestion.state}` : '')}
                </span>
                <span className="text-gray-500">{suggestion.country}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      
      <Popover open={showCalendar} onOpenChange={setShowCalendar}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "h-10 w-10 p-0 rounded-full border-gray-200 transition-colors",
              (dateRange?.from || dateRange?.to) && "bg-red-50 border-red-200"
            )}
          >
            <CalendarIcon className={cn("h-4 w-4", (dateRange?.from || dateRange?.to) ? "text-[#E53935]" : "text-gray-500")} />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="center">
          <Calendar
            mode="range"
            selected={dateRange}
            onSelect={setDateRange}
            numberOfMonths={2}
            defaultMonth={dateRange.from}
            classNames={{
              day_selected: "bg-[#E53935] text-white hover:bg-[#E53935] hover:text-white focus:bg-[#E53935] focus:text-white",
              day_today: "bg-gray-100 text-gray-900",
              day_range_middle: "aria-selected:bg-red-50 aria-selected:text-red-900",
            }}
          />
        </PopoverContent>
      </Popover>

      <div className="relative">
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />
        <Button
          variant="outline"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "h-10 w-10 p-0 rounded-full border-gray-200 transition-colors",
            imageUrl && "bg-blue-50 border-blue-200 text-blue-600"
          )}
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImageIcon className="h-4 w-4" />
          )}
        </Button>
        {imageUrl && (
           <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-32 h-24 bg-white rounded-lg shadow-lg border p-1 z-50">
             <img src={imageUrl} alt="Preview" className="w-full h-full object-cover rounded" />
             <button 
               onClick={(e) => { e.stopPropagation(); setImageUrl(null); }}
               className="absolute -top-2 -right-2 bg-white rounded-full p-0.5 border shadow-sm hover:bg-gray-100"
             >
               <X className="w-3 h-3 text-gray-500" />
             </button>
           </div>
        )}
      </div>

      <Button
        onClick={handleSubmit}
        disabled={isLoading || !location.trim() || !dateRange.from || !dateRange.to}
        className="bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-full px-6 h-10"
      >
        Post
      </Button>
    </div>
  );
}