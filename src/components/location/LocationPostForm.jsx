import React, { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Calendar as CalendarIcon, MapPin } from "lucide-react";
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
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Return 5 location suggestions for "${location}". Return city, state (if applicable, e.g. for US), state_code (2 letters, e.g. NY), country, country_code (2 letters), latitude and longitude.`,
        response_json_schema: {
          type: "object",
          properties: {
            locations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  city: { type: "string" },
                  state: { type: "string" },
                  state_code: { type: "string" },
                  country: { type: "string" },
                  country_code: { type: "string" },
                  lat: { type: "number" },
                  lng: { type: "number" }
                }
              }
            }
          }
        }
      });
      setSuggestions(result.locations || []);
      setIsSearching(false);
    };

    const debounce = setTimeout(searchLocations, 300);
    return () => clearTimeout(debounce);
  }, [location]);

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
    
    const parts = location.split(',').map(p => p.trim());
    const city = parts[0] || '';
    const country = parts[1] || parts[0] || '';
    
    // Use selected suggestion coordinates if available and matches the input
    let coordinates = null;
    if (selectedSuggestion && 
        location.includes(selectedSuggestion.city) && 
        location.includes(selectedSuggestion.country)) {
      coordinates = {
        lat: selectedSuggestion.lat,
        lng: selectedSuggestion.lng
      };
    }

    onSubmit({
      city,
      country,
      state: selectedSuggestion?.state || null,
      state_code: selectedSuggestion?.state_code || null,
      country_code: selectedSuggestion?.country_code || null,
      coordinates,
      start_date: format(dateRange.from, 'yyyy-MM-dd'),
      end_date: dateRange.to ? format(dateRange.to, 'yyyy-MM-dd') : format(dateRange.from, 'yyyy-MM-dd'),
    });
    
    setLocation('');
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
                <span className="text-gray-900">{suggestion.city}</span>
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