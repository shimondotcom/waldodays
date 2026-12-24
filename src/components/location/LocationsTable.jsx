import React, { useState } from 'react';
import { format, differenceInDays, parseISO, addDays, subDays } from "date-fns";
import { Pencil, AlertTriangle, Send, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DeliveryBadge } from "@/components/delivery/DeliveryReport";
import { formatDate, placeCountry, t, tn } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';


export default function LocationsTable({ 
  locations, 
  onEdit,
  onShare,
  showSharedWith = true,
  deliverySummaries = {},
  deliveryInsights = false,
  onOpenDelivery,
  proposed = [],
}) {

  const calculateDuration = (start, end) => {
    if (!end) {
      const days = differenceInDays(new Date(), parseISO(start)) + 1;
      return tn(days, '{n} day', '{n} days');
    }
    const nights = differenceInDays(parseISO(end), parseISO(start));
    if (nights <= 0) return tn(1, '{n} day', '{n} days');
    return tn(nights, '{n} night', '{n} nights');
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
  const todayDate = parseISO(today);
  // A trip that hasn't started yet: blue where the current one is green, and
  // when it starts under its start date ("in 3 weeks").
  const isUpcoming = (l) => l.start_date > today;
  const upcomingProposed = (proposed || []).filter((p) => p?.day > today).sort((a, b) => b.day.localeCompare(a.day));
  const startsIn = (start) => {
    const days = differenceInDays(parseISO(start), todayDate);
    if (days === 1) return t('tomorrow');
    if (days < 14) return tn(days, 'in {n} day', 'in {n} days');
    if (days < 60) return tn(Math.round(days / 7), 'in {n} week', 'in {n} weeks');
    return tn(Math.round(days / 30), 'in {n} month', 'in {n} months');
  };

  const niceDate = (date) => {
    if (!date) return t('Open Ended');
    return formatDate(parseISO(date));
  };

  if (!locations || locations.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        {t('No locations posted yet. Start by posting where you are!')}
      </div>
    );
  }

  return (
    // Desktop: one grid for the whole table, so the header and every row share
    // the same columns (via subgrid). Start, duration and end get equal widths,
    // so the gaps between them match; the last column (who got the update, and edit) sizes to its contents.
    <div className="bg-surface rounded-2xl overflow-hidden border border-gray-200 shadow-sm md:grid md:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)_minmax(0,1.1fr)_auto] md:gap-x-6">
      {/* Desktop Header */}
      <div className="hidden md:grid col-span-full grid-cols-subgrid px-6 py-3 bg-gray-50 border-b border-gray-200 text-gray-500 text-xs font-semibold uppercase tracking-wider">
        <div>{t('Start')}</div>
        <div>{t('Duration')}</div>
        <div>{t('End')}</div>
        <div>{t('City')}</div>
        <div>{t('Country')}</div>
        {/* No title: this column holds the "Sent to N" badge, when there is one, and the edit button. A header made the pencils look like a "Sent to" list. */}
        <div aria-hidden="true" />
      </div>

      {/* Mobile Header */}
      <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 bg-gray-50 border-b border-gray-200 text-gray-500 text-xs font-semibold uppercase tracking-wider">
        <div className="col-span-5">{t('Dates')}</div>
        <div className="col-span-7">{t('City')}</div>
      </div>

      {/* Rows */}


      <div className="divide-y divide-gray-50 md:col-span-full md:grid md:grid-cols-subgrid">
        {locations.map((loc, index) => {
          // Proposed days from the calendar go in date order among the trips.
          const before = upcomingProposed.filter((p) => p.day >= loc.start_date && (index === 0 || p.day < locations[index - 1].start_date));
          const isCurrent = loc.id === currentId;
          const upcoming = isUpcoming(loc);
          const nextLoc = locations[index + 1];
          let gapElement = null;

          // Missing days are only missing once they've happened: a gap before a
          // planned trip is just the time until you leave, so it's cut at today
          // and not shown at all when it lies wholly ahead.
          if (nextLoc && nextLoc.end_date) {
             const currentStart = parseISO(loc.start_date);
             const prevEnd = parseISO(nextLoc.end_date);
             const diff = differenceInDays(currentStart, prevEnd);
             const gapStart = addDays(prevEnd, 1);
             const lastGapDay = subDays(currentStart, 1);
             const gapEnd = lastGapDay > todayDate ? todayDate : lastGapDay;

             if (diff > 1 && gapStart <= todayDate) {
                
                gapElement = (
                  <div className="md:col-span-full bg-yellow-50 border-y border-yellow-100 px-6 py-2 flex items-center justify-center gap-2 text-sm text-yellow-800">
                    <AlertTriangle className="w-4 h-4 text-yellow-600" />
                    <span>{tx('Missing location data between <0>{gapStart}</0> and <1>{gapEnd}</1>', { gapStart: formatDate(gapStart, 'day'), gapEnd: formatDate(gapEnd, 'day') }, [<strong />, <strong />])}</span>
                  </div>
                );
             }
          }
          
          return (
            <React.Fragment key={loc.id}>
              {before.map((p) => <ProposedRow key={`p-${p.day}`} plan={p} startsIn={startsIn} niceDate={niceDate} />)}
              {/* Desktop Row */}
              <div className="hidden md:grid col-span-full grid-cols-subgrid px-6 py-4 items-center hover:bg-gray-50 transition-colors">
                <div className="text-sm text-gray-700">
                  {niceDate(loc.start_date)}
                  {upcoming && <div className="text-xs text-sky-700 mt-0.5">{startsIn(loc.start_date)}</div>}
                </div>
                <div>
                  <Badge 
                    variant="outline" 
                    className={"whitespace-nowrap " + (isCurrent
                      ? "bg-green-50 text-green-700 border-green-200"
                      : upcoming
                        ? "bg-sky-50 text-sky-700 border-sky-200"
                        : "bg-gray-50 text-gray-600 border-gray-200")
                    }
                  >
                    {calculateDuration(loc.start_date, loc.end_date)}
                  </Badge>
                </div>
                <div className="text-sm text-gray-700">
                  {niceDate(loc.end_date)}
                </div>
                <div className="text-sm text-gray-900 font-medium">
                  {loc.city}{loc.state_code ? `, ${loc.state_code}` : (loc.state ? `, ${loc.state}` : '')}
                  <TripSource loc={loc} />
                </div>
                <div className="text-sm text-gray-700">
                  {placeCountry(loc)}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <DeliveryBadge
                    summary={deliverySummaries[loc.id]}
                    insights={deliveryInsights}
                    onClick={() => onOpenDelivery?.(loc)}
                  />
                  {showSharedWith && loc.shared_with?.length > 0 && (
                    <div className="flex -space-x-2 rtl:space-x-reverse rtl:space-x-reverse me-2">
                      {loc.shared_with.slice(0, 3).map((userId, i) => (
                        <Avatar key={i} className="w-6 h-6 border-2 border-surface">
                          <AvatarFallback className="text-xs bg-gray-100">
                            {userId.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                    </div>
                  )}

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
                <div className={`w-1 rounded-full ${isCurrent ? 'bg-green-300' : upcoming ? 'bg-sky-300' : 'bg-transparent'}`} />
                <div className="flex flex-col text-sm text-gray-700">
                  <span>{niceDate(loc.end_date)}</span>
                  <span>{niceDate(loc.start_date)}</span>
                  {upcoming && <span className="text-xs text-sky-700">{startsIn(loc.start_date)}</span>}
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
        {upcomingProposed
          .filter((p) => !locations.length || p.day < locations[locations.length - 1].start_date)
          .map((p) => <ProposedRow key={`p-${p.day}`} plan={p} startsIn={startsIn} niceDate={niceDate} />)}
      </div>

    </div>
  );
}

// A day ahead your calendar has you somewhere in person (a wedding, a dinner at
// an address). Scheduled, not certain: plans change, so it isn't a trip, isn't
// counted and can't be edited. It turns into a real stay once the day comes.
function ProposedRow({ plan, startsIn, niceDate }) {
  const place = `${plan.city}${plan.state_code ? `, ${plan.state_code}` : (plan.state ? `, ${plan.state}` : '')}`;
  const note = t('From an event on your Google Calendar. Not counted until the day comes.');
  return (
    <div className="md:col-span-full md:grid md:grid-cols-subgrid px-2 md:px-3 py-1.5" title={note}>
      {/* Desktop */}
      <div className="hidden md:grid col-span-full grid-cols-subgrid px-3 py-3 items-center rounded-xl border border-dashed border-gray-300 text-gray-500">
        <div className="text-sm">
          {niceDate(plan.day)}
          <div className="text-xs text-gray-400 mt-0.5">{startsIn(plan.day)}</div>
        </div>
        <div>
          <Badge variant="outline" className="whitespace-nowrap border-dashed border-gray-300 bg-transparent text-gray-500">{t('Scheduled')}</Badge>
        </div>
        <div className="text-sm text-gray-400">{tn(1, '{n} day', '{n} days')}</div>
        <div className="text-sm font-medium">
          {place}
          <CalendarDays className="inline w-3.5 h-3.5 ms-1.5 align-middle text-gray-400" aria-label={t('From Google Calendar')} />
        </div>
        <div className="text-sm">{placeCountry(plan)}</div>
        <div className="text-xs text-gray-400 text-end whitespace-nowrap">{t('Not certain')}</div>
      </div>
      {/* Phone */}
      <div className="md:hidden grid grid-cols-12 gap-2 px-2 py-2.5 items-center rounded-xl border border-dashed border-gray-300 text-gray-500">
        <div className="col-span-5 flex flex-col text-sm">
          <span>{niceDate(plan.day)}</span>
          <span className="text-xs text-gray-400">{startsIn(plan.day)}</span>
        </div>
        <div className="col-span-7 text-sm font-medium">
          {place}
          <span className="block text-xs font-normal text-gray-400">{t('Scheduled, not certain')}</span>
        </div>
      </div>
    </div>
  );
}

// Where a trip came from, and whether your People still haven't been told about it.
function TripSource({ loc }) {
  if (loc.source !== 'google_calendar') return null;
  return (
    <span className="inline-flex items-center gap-1 ms-1.5 align-middle">
      <CalendarDays className="w-3.5 h-3.5 text-gray-400" aria-label={t('From Google Calendar')}>
        <title>{t('From Google Calendar')}</title>
      </CalendarDays>
      {loc.needs_review && (
        <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-px">
          {t('People not told yet')}
        </span>
      )}
    </span>
  );
}
