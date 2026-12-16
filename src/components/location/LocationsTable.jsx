import React, { useState } from 'react';
import { format, differenceInDays, parseISO, addDays, subDays } from "date-fns";
import { Pencil, AlertTriangle, Send, Lock, Globe, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DeliveryBadge } from "@/components/delivery/DeliveryReport";


export default function LocationsTable({ 
  locations, 
  onEdit,
  onShare,
  onSetVisibility,
  showSharedWith = true,
  deliverySummaries = {},
  deliveryInsights = false,
  onOpenDelivery,
}) {

  const calculateDuration = (start, end) => {
    if (!end) {
      const days = differenceInDays(new Date(), parseISO(start)) + 1;
      return `${days} days`;
    }
    const nights = differenceInDays(parseISO(end), parseISO(start));
    if (nights <= 0) return '1 day';
    return nights === 1 ? '1 night' : `${nights} nights`;
  };

  // The trip you're on: the one covering today (end day included). If today
  // falls after your last trip ended and nothing newer has been posted, that
  // last trip is still where Waldo thinks you are, so it counts as current.
  const today = format(new Date(), 'yyyy-MM-dd');
  const coversToday = (l) => l.start_date <= today && (!l.end_date || l.end_date >= today);
  const currentTrip =
    locations?.find(coversToday) ||
    locations?.find((l) => l.start_date <= today);
  const currentId = currentTrip?.id;

  const formatDate = (date) => {
    if (!date) return 'Open Ended';
    return format(parseISO(date), "dd MMM ''yy");
  };

  if (!locations || locations.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No locations posted yet. Start by posting where you are!
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
      {/* Desktop Header */}
      <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-200 text-gray-500 text-xs font-semibold uppercase tracking-wider">
        <div className="col-span-2">Start</div>
        <div className="col-span-1">Duration</div>
        <div className="col-span-2">End</div>
        <div className="col-span-2">City</div>
        <div className="col-span-2">Country</div>
        <div className="col-span-3 text-right">Sent to</div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 bg-gray-50 border-b border-gray-200 text-gray-500 text-xs font-semibold uppercase tracking-wider">
        <div className="col-span-5">Dates</div>
        <div className="col-span-7">City</div>
      </div>

      {/* Rows */}


      <div className="divide-y divide-gray-50">
        {locations.map((loc, index) => {
          const isCurrent = loc.id === currentId;
          const nextLoc = locations[index + 1];
          let gapElement = null;

          if (nextLoc && nextLoc.end_date) {
             const currentStart = parseISO(loc.start_date);
             const prevEnd = parseISO(nextLoc.end_date);
             const diff = differenceInDays(currentStart, prevEnd);
        
             if (diff > 1) {
                const gapStart = addDays(prevEnd, 1);
                const gapEnd = subDays(currentStart, 1);
                
                gapElement = (
                  <div className="bg-yellow-50 border-y border-yellow-100 px-6 py-2 flex items-center justify-center gap-2 text-sm text-yellow-800">
                    <AlertTriangle className="w-4 h-4 text-yellow-600" />
                    <span>Missing location data between <strong>{format(gapStart, "d MMM")}</strong> and <strong>{format(gapEnd, "d MMM")}</strong></span>
                  </div>
                );
             }
          }
          
          return (
            <React.Fragment key={loc.id}>
              {/* Desktop Row */}
              <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-gray-50 transition-colors">
                <div className="col-span-2 text-sm text-gray-700">
                  {formatDate(loc.start_date)}
                </div>
                <div className="col-span-1">
                  <Badge 
                    variant="outline" 
                    className={"whitespace-nowrap " + (isCurrent 
                      ? "bg-green-50 text-green-700 border-green-200" 
                      : "bg-gray-50 text-gray-600 border-gray-200")
                    }
                  >
                    {calculateDuration(loc.start_date, loc.end_date)}
                  </Badge>
                </div>
                <div className="col-span-2 text-sm text-gray-700">
                  {formatDate(loc.end_date)}
                </div>
                <div className="col-span-2 text-sm text-gray-900 font-medium">
                  {loc.city}{loc.state_code ? `, ${loc.state_code}` : (loc.state ? `, ${loc.state}` : '')}
                  <TripSource loc={loc} />
                </div>
                <div className="col-span-2 text-sm text-gray-700">
                  {loc.country}
                </div>
                <div className="col-span-3 flex items-center justify-end gap-2">
                  <DeliveryBadge
                    summary={deliverySummaries[loc.id]}
                    insights={deliveryInsights}
                    onClick={() => onOpenDelivery?.(loc)}
                  />
                  {showSharedWith && loc.shared_with?.length > 0 && (
                    <div className="flex -space-x-2 mr-2">
                      {loc.shared_with.slice(0, 3).map((userId, i) => (
                        <Avatar key={i} className="w-6 h-6 border-2 border-surface">
                          <AvatarFallback className="text-xs bg-gray-100">
                            {userId.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                    </div>
                  )}

                  <VisibilityToggle loc={loc} onSetVisibility={onSetVisibility} />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(loc)}
                    className="h-8 w-8 text-gray-400 hover:text-brand"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Mobile Row */}
              <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-gray-50 transition-colors">
              <div className="col-span-5 flex items-stretch gap-2">
                {/* Green line indicator for active location */}
                <div className={`w-1 rounded-full ${isCurrent ? 'bg-green-300' : 'bg-transparent'}`} />
                <div className="flex flex-col text-sm text-gray-700">
                  <span>{formatDate(loc.end_date)}</span>
                  <span>{formatDate(loc.start_date)}</span>
                </div>
              </div>
              <div className="col-span-5 text-sm text-gray-900 font-medium">
              {loc.city}{loc.state_code ? `, ${loc.state_code}` : (loc.state ? `, ${loc.state}` : '')}
                  <TripSource loc={loc} />
              <DeliveryBadge
                summary={deliverySummaries[loc.id]}
                insights={deliveryInsights}
                onClick={() => onOpenDelivery?.(loc)}
                className="mt-1.5 flex w-fit"
              />
              </div>
              <div className="col-span-2 flex justify-end">
                <VisibilityToggle loc={loc} onSetVisibility={onSetVisibility} />

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onEdit(loc)}
                  className="h-8 w-8 text-gray-400"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </div>
              </div>
              
              {/* Gap Banner */}
              {gapElement}
            </React.Fragment>
          );
        })}
      </div>

    </div>
  );
}

// Private (the default) or shared. A shared trip shows on your profile and
// email signature, and your People get an email on the day you arrive.
function VisibilityToggle({ loc, onSetVisibility }) {
  if (!onSetVisibility) return null;
  const shared = loc.visibility !== 'private';
  const label = shared
    ? 'Shared: on your profile and signature, and your People hear when you arrive. Tap to make private.'
    : 'Private: only you see this trip. Tap to share it.';
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-pressed={shared}
            onClick={() => onSetVisibility(loc, shared ? 'private' : 'public')}
            className={"h-8 w-8 " + (shared ? "text-brand hover:text-brand-dark" : "text-gray-400 hover:text-gray-600")}
          >
            {shared ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Where a trip came from, and whether it's still waiting to be shared.
function TripSource({ loc }) {
  if (loc.source !== 'google_calendar') return null;
  return (
    <span className="inline-flex items-center gap-1 ml-1.5 align-middle">
      <CalendarDays className="w-3.5 h-3.5 text-gray-400" aria-label="From Google Calendar">
        <title>From Google Calendar</title>
      </CalendarDays>
      {loc.needs_review && (
        <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-px">
          Not shared yet
        </span>
      )}
    </span>
  );
}
