import React, { useState, useEffect, useRef } from 'react';
import { Input } from "@/components/ui/input";
import { MapPin, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function LocationSearchInput({ onSelect, placeholder = "Search a location", className, defaultValue = "" }) {
  const [query, setQuery] = useState(defaultValue);

  useEffect(() => {
    if (defaultValue) {
      setQuery(defaultValue);
    }
  }, [defaultValue]);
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
      if (query.length < 2) {
        setSuggestions([]);
        return;
      }
      
      setIsSearching(true);
      try {
        const result = await base44.integrations.Core.InvokeLLM({
          prompt: `Return 5 location suggestions for "${query}". Return city, state (if applicable), state_code (2 letters), country, country_code (2 letters), latitude and longitude.`,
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
      } catch (error) {
        console.error("Search failed", error);
      } finally {
        setIsSearching(false);
      }
    };

    const debounce = setTimeout(searchLocations, 500);
    return () => clearTimeout(debounce);
  }, [query]);

  const handleSelect = (suggestion) => {
    let displayQuery = `${suggestion.city}, `;
    if (suggestion.country_code === 'US' || suggestion.country === 'United States') {
        if (suggestion.state_code) displayQuery += `${suggestion.state_code}, `;
        else if (suggestion.state) displayQuery += `${suggestion.state}, `;
    } else {
        if (suggestion.state) displayQuery += `${suggestion.state}, `;
    }
    displayQuery += suggestion.country;

    setQuery(displayQuery);
    setShowSuggestions(false);
    if (onSelect) {
      onSelect(suggestion);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <Input
          ref={inputRef}
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowSuggestions(true);
          }}
          onFocus={() => query.length >= 2 && setShowSuggestions(true)}
          className={className}
        />
        {isSearching && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          </div>
        )}
      </div>
      
      {showSuggestions && suggestions.length > 0 && (
        <div 
          ref={suggestionsRef}
          className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden max-h-64 overflow-y-auto"
        >
          {suggestions.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => handleSelect(suggestion)}
              className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 text-left text-sm transition-colors"
            >
              <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <div>
                <div className="text-gray-900 font-medium">{suggestion.city}</div>
                <div className="text-gray-500 text-xs">{suggestion.country}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}