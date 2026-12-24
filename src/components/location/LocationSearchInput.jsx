import React, { useState, useEffect, useRef } from 'react';
import { Input } from "@/components/ui/input";
import { MapPin, Loader2 } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { placeCountry, t } from '@/lib/i18n';

export default function LocationSearchInput({ onSelect, placeholder = t('Search a location'), className, defaultValue = "" }) {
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
        const { data } = await waldo.functions.invoke('searchLocations', { query: query });
        setSuggestions(data.locations || []);
      } catch (error) {
        console.error("Search failed", error);
        setSuggestions([]);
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
          <div className="absolute end-3 top-1/2 -translate-y-1/2">
            <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          </div>
        )}
      </div>
      
      {showSuggestions && suggestions.length > 0 && (
        <div 
          ref={suggestionsRef}
          className="absolute top-full start-0 end-0 mt-1 bg-surface border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden max-h-64 overflow-y-auto"
        >
          {suggestions.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => handleSelect(suggestion)}
              className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 text-start text-sm transition-colors"
            >
              <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <div>
                <div className="text-gray-900 font-medium">
                  {suggestion.city}
                  {suggestion.state_code ? `, ${suggestion.state_code}` : (suggestion.state ? `, ${suggestion.state}` : '')}
                </div>
                <div className="text-gray-500 text-xs">{placeCountry(suggestion)}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}