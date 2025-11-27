import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

export default function LocationPostForm({ onSubmit, isLoading }) {
  const [location, setLocation] = useState('');
  const [dateRange, setDateRange] = useState({ from: new Date(), to: undefined });
  const [showCalendar, setShowCalendar] = useState(false);

  const handleSubmit = () => {
    if (!location.trim()) return;
    
    const parts = location.split(',').map(p => p.trim());
    const city = parts[0] || '';
    const country = parts[1] || parts[0] || '';
    
    onSubmit({
      city,
      country,
      start_date: format(dateRange.from, 'yyyy-MM-dd'),
      end_date: dateRange.to ? format(dateRange.to, 'yyyy-MM-dd') : null,
    });
    
    setLocation('');
    setDateRange({ from: new Date(), to: undefined });
  };

  return (
    <div className="flex items-center gap-2 justify-center">
      <Input
        placeholder="Where are you?"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        className="w-48 md:w-64 bg-white border-gray-200 rounded-full px-4 h-10"
        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
      />
      
      <Popover open={showCalendar} onOpenChange={setShowCalendar}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="h-10 w-10 p-0 rounded-full border-gray-200"
          >
            <CalendarIcon className="h-4 w-4 text-gray-500" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="center">
          <Calendar
            mode="range"
            selected={dateRange}
            onSelect={setDateRange}
            numberOfMonths={2}
            defaultMonth={dateRange.from}
          />
        </PopoverContent>
      </Popover>
      
      <Button
        onClick={handleSubmit}
        disabled={isLoading || !location.trim()}
        className="bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-full px-6 h-10"
      >
        Post
      </Button>
    </div>
  );
}