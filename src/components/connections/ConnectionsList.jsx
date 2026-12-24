import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, Trash2, Pencil, Mail, ArrowRight, ArrowLeftRight, MapPin, Home } from "lucide-react";
import { untilLabel } from '../../../supabase/functions/_shared/whereAreYou.js';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from '@/hooks/use-mobile';
import { inWaldoApp } from '@/lib/waldoApp';
import { cn } from '@/lib/utils';
import { formatNumber, t } from '@/lib/i18n';

// What to call someone: their name, else however they were added.
function nameOf(connection) {
  if (connection.name) return connection.name;
  if (connection.first_name) return [connection.first_name, connection.last_name].filter(Boolean).join(' ');
  return connection.connected_user_name || connection.email || connection.connected_user_email || connection.phone || connection.mobile_phone || t('Unknown');
}

// People who added you, but whom you haven't added. That connection is theirs,
// so there's nothing here for you to edit or delete.
const isTheirs = (connection) => String(connection.id).startsWith('incoming_');

const THEIRS_NOTE = t('They share their city with you. You haven’t added them, so there’s nothing to edit or delete.');

export default function ConnectionsList({ connections, isLoading, currentUserLocation, onDelete, onEdit, onInvite, showStatus = true }) {
  const isMobile = useIsMobile();
  // Phones: one actions sheet for the whole list, for whoever's gear was
  // tapped. `sheetFor` stays set while the sheet slides away.
  const [sheetFor, setSheetFor] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Calculate distance between two coordinates
  const calculateDistance = (lat1, lng1, lat2, lng2) => {
    if (!lat1 || !lng1 || !lat2 || !lng2) return null;
    const R = 3959; // Earth's radius in miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return Math.round(R * c);
  };

  const formatDistance = (miles) => {
    if (!miles) return null;
    return t('{n} mi', { n: formatNumber(miles) });
  };

  if (isLoading) {
    return (
      <div className="bg-surface rounded-xl border border-gray-100 divide-y divide-gray-50">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between px-4 py-4 md:px-6">
            <div className="flex items-center gap-3 md:gap-4">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (!connections || connections.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        {t('No connections yet. Add people to see them here!')}
      </div>
    );
  }

  return (
    // One list; on a wide screen, cards in columns, so a name and its options
    // stay close together.
    <div className="bg-surface rounded-xl border border-gray-100 divide-y divide-gray-50 min-[1100px]:grid min-[1100px]:grid-cols-2 min-[1800px]:grid-cols-3 min-[1100px]:gap-3 min-[1100px]:divide-y-0 min-[1100px]:border-0 min-[1100px]:bg-transparent">
      {connections.map((connection) => {
        const distance = calculateDistance(
          currentUserLocation?.lat,
          currentUserLocation?.lng,
          connection.location?.lat,
          connection.location?.lng
        );

        const displayName = nameOf(connection);
        const displayEmail = connection.email || connection.connected_user_email;
        const displayPhone = connection.phone || connection.mobile_phone;

        const initials = displayName === t('Unknown') ? "?" : displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

        // Status Icons
        const SharingIcon = () => {
            if (!showStatus) return null;
            if (connection.sharing_with_me) {
                const expiresAt = connection.current_location?.expires_at;
                const tooltip = expiresAt
                    ? t('Sharing location with each other (their share expires {expiresAt})', { expiresAt })
                    : t('Sharing location with each other');
                return <div className="bg-green-50 border border-green-200 rounded-full p-1.5" title={tooltip}><ArrowLeftRight className="w-4 h-4 text-green-600" /></div>;
            }
            if (connection.sharing_with_them) {
                return <div className="bg-blue-50 border border-blue-200 rounded-full p-1.5" title={t('You are sharing your location with them')}><ArrowRight className="w-4 h-4 text-blue-500" /></div>;
            }
            return null;
        };

        return (
          <div 
            key={connection.id}
            className="flex items-center justify-between px-4 py-4 md:px-6 hover:bg-gray-50 transition-colors min-[1100px]:min-w-0 min-[1100px]:px-5 min-[1100px]:rounded-xl min-[1100px]:border min-[1100px]:border-gray-200 min-[1100px]:bg-surface min-[1100px]:hover:bg-gray-50"
          >
            <div className="flex items-center gap-3 md:gap-4 relative min-[1100px]:min-w-0">
              <div className="relative">
                  <Avatar className="w-10 h-10 md:w-12 md:h-12">
                    <AvatarImage src={connection.connected_user_avatar || connection.avatar} />
                    <AvatarFallback className="bg-brand text-white font-semibold">
                        {initials}
                    </AvatarFallback>
                  </Avatar>
                  {showStatus && (connection.sharing_with_them || connection.sharing_with_me) && (
                      <div className="absolute -bottom-2 -end-2 shadow-sm z-10">
                          <SharingIcon />
                      </div>
                  )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="font-medium text-gray-900 text-sm md:text-base truncate">
                  {displayName}
                </div>
                {displayEmail && (
                  <div className="text-xs text-gray-500 mb-0.5 truncate">
                    {displayEmail}
                  </div>
                )}
                {['bounced', 'complained'].includes((connection.connection_obj || connection).email_status) && (
                  <div className="text-xs text-amber-700 mb-0.5">
                    {(connection.connection_obj || connection).email_status === 'bounced'
                      ? t('Emails to this address bounce. Edit it to start sending again.')
                      : t('This address reported Waldo emails as spam, so it no longer gets them.')}
                  </div>
                )}
                {displayPhone && (
                  <div className="text-xs text-gray-500 mb-0.5 truncate">
                    {displayPhone}
                  </div>
                )}
                {connection.current_location ? (
                  <div className="text-xs md:text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                    {connection.current_location.is_home_base
                      ? <Home className="w-3 h-3 text-brand flex-shrink-0" />
                      : <MapPin className="w-3 h-3 text-gray-400 flex-shrink-0" />
                    }
                    <span className="truncate">
                      {connection.current_location.city}{connection.current_location.state ? `, ${connection.current_location.state}` : ''}, {connection.current_location.country}
                      {connection.current_location.until && <span className="text-gray-400"> · {untilLabel(connection.current_location.until)}</span>}
                    </span>
                  </div>
                ) : connection.sharing_with_me ? (
                  <div className="text-xs md:text-sm text-gray-400 mt-0.5">{t('No location yet')}</div>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2 md:gap-3">
              {!connection.invited && connection.connected_user_email && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 w-9 md:h-8 md:w-auto md:gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50 px-0 md:px-3"
                  onClick={() => onInvite && onInvite(connection)}
                >
                  <Mail className="w-4 h-4" />
                  <span className="hidden md:inline">{t('Invite')}</span>
                </Button>
              )}
              {distance && (
                <div className="text-xs md:text-sm text-gray-500 hidden md:block">
                  {formatDistance(distance)}
                </div>
              )}
              
              {/* Mobile: Sheet (below), Desktop: DropdownMenu */}
              {isMobile ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-gray-400 hover:text-gray-600"
                  aria-label={t('Options for {displayName}', { displayName })}
                  onClick={() => { setSheetFor(connection); setSheetOpen(true); }}
                >
                  <Settings className="w-5 h-5" />
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-gray-400 hover:text-gray-600" aria-label={t('Options for {displayName}', { displayName })}>
                      <Settings className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isTheirs(connection) ? (
                      <p className="max-w-60 px-2 py-1.5 text-sm text-gray-500">{THEIRS_NOTE}</p>
                    ) : (
                      <>
                        <DropdownMenuItem
                          onClick={() => onEdit && onEdit(connection)}
                          className="min-h-[36px]"
                        >
                          <Pencil className="w-4 h-4 me-2" />
                          {t('Edit Connection')}
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-red-600 focus:text-red-600 focus:bg-red-50 min-h-[36px]"
                          onClick={() => onDelete && onDelete(connection.id)}
                        >
                          <Trash2 className="w-4 h-4 me-2" />
                          {t('Delete Connection')}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        );
      })}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        {sheetFor && (
          <SheetContent
            side="bottom"
            // The iPhone app draws its tab bar over the bottom of the page.
            className={cn('rounded-t-2xl px-4 pt-5', inWaldoApp() ? 'pb-28' : 'pb-[max(1rem,env(safe-area-inset-bottom))]')}
          >
            <SheetHeader className="px-2 pe-8 text-start">
              <SheetTitle className="text-base truncate">{nameOf(sheetFor)}</SheetTitle>
              <SheetDescription className={isTheirs(sheetFor) ? undefined : 'sr-only'}>
                {isTheirs(sheetFor) ? THEIRS_NOTE : t('Edit or delete this connection.')}
              </SheetDescription>
            </SheetHeader>
            {!isTheirs(sheetFor) && (
              <div className="py-2">
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg px-2 min-h-[48px] text-sm font-medium text-gray-700 active:bg-gray-50"
                  onClick={() => { setSheetOpen(false); onEdit?.(sheetFor); }}
                >
                  <Pencil className="w-4 h-4" />
                  {t('Edit Connection')}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg px-2 min-h-[48px] text-sm font-medium text-red-600 active:bg-red-50"
                  onClick={() => { setSheetOpen(false); onDelete?.(sheetFor.id); }}
                >
                  <Trash2 className="w-4 h-4" />
                  {t('Delete Connection')}
                </button>
              </div>
            )}
            <SheetClose asChild>
              <Button variant="outline" className="mt-2 w-full h-11">{t('Close')}</Button>
            </SheetClose>
          </SheetContent>
        )}
      </Sheet>
    </div>
  );
}
