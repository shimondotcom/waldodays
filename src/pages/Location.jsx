import { useState, useEffect } from 'react';
import { waldo } from '@/api/waldoClient';
import { deliverySummariesQuery } from '@/lib/updatesQuery';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import LocationPostForm from '../components/location/LocationPostForm';
import LocationSearchInput from '../components/location/LocationSearchInput';
import LocationsTable from '../components/location/LocationsTable';
import CSVImportExport from '../components/location/CSVImportExport';
import HomeBaseSection from '../components/location/HomeBaseSection';
import GoogleCalendarCard from '../components/location/GoogleCalendarCard';
import PullToRefresh from '../components/ui/PullToRefresh';
import { DeliveryReportDialog } from '../components/delivery/DeliveryReport';
import { Navigate, useLocation } from 'react-router-dom';
import { myLocationsQuery } from '@/lib/locationsQuery';
import { TABLE_PAGE_WIDTH } from '@/lib/pageWidth';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2 } from "lucide-react";
import { placeCountry, t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

// Trips: add, import and edit where you've been. The city people see you in,
// days per country and rules are on the Dashboard (Dashboard.jsx). The iPhone app
// shows this page in its Trips tab.
export default function Location() {
  const { search } = useLocation();
  const [editingLocation, setEditingLocation] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [overlapError, setOverlapError] = useState(null);
  const [deliveryTrip, setDeliveryTrip] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const checkAuth = async () => {
      const isAuth = await waldo.auth.isAuthenticated();
      if (!isAuth) {
        window.location.replace(createPageUrl('Home'));
        return;
      }
      const userData = await waldo.auth.me();
      setUser(userData);
      setIsAuthChecked(true);
    };
    checkAuth();
  }, []);

  const { data: locations = [], isLoading } = useQuery({ ...myLocationsQuery, staleTime: 0 });

  // In-person events ahead on your calendar, shown in the table as proposed days
  // (same query as GoogleCalendarCard, so it's fetched once).
  const { data: calendarStatus } = useQuery({
    queryKey: ['googleCalendar'],
    queryFn: async () => (await waldo.functions.invoke('googleCalendar', { action: 'status' })).data,
    enabled: isAuthChecked,
    staleTime: 30_000,
  });

  // Who got each trip update (badges in the table; details in DeliveryReportDialog).
  const { data: delivery } = useQuery({ ...deliverySummariesQuery, enabled: isAuthChecked, staleTime: 60_000 });

  // Real-time subscription: keep data fresh when changes come from other tabs or automations
  useEffect(() => {
    const unsubscribe = waldo.entities.LocationEvent.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ['myLocations'] });
    });
    return unsubscribe;
  }, []);

  const createMutation = useMutation({
    mutationFn: (data) => waldo.entities.LocationEvent.create(data),
    onMutate: async (newData) => {
      await queryClient.cancelQueries({ queryKey: ['myLocations'] });
      const previous = queryClient.getQueryData(['myLocations']);
      const tempId = 'temp-' + Date.now();
      queryClient.setQueryData(['myLocations'], (old) => [
        { ...newData, id: tempId, created_by: user?.email },
        ...(old || [])
      ]);
      return { previous };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
    onError: (err, newData, context) => {
      queryClient.setQueryData(['myLocations'], context.previous);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => waldo.entities.LocationEvent.update(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['myLocations'] });
      const previous = queryClient.getQueryData(['myLocations']);
      queryClient.setQueryData(['myLocations'], (old) => 
        old.map(loc => loc.id === id ? { ...loc, ...data } : loc)
      );
      return { previous };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myLocations'] });
      setEditingLocation(null);
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(['myLocations'], context.previous);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => waldo.entities.LocationEvent.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['myLocations'] });
      const previous = queryClient.getQueryData(['myLocations']);
      queryClient.setQueryData(['myLocations'], (old) => old.filter(loc => loc.id !== id));
      return { previous };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
    onError: (err, variables, context) => {
      queryClient.setQueryData(['myLocations'], context.previous);
    },
  });

  const importMutation = useMutation({
    mutationFn: (data) => waldo.entities.LocationEvent.bulkCreate(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
  });

  const handlePost = async (locationData) => {
    // Every trip is private: no public page lists it. Your People (the ones you
    // added or approved) get an email on the day you arrive, and your email
    // signature shows only the city you're in now.
    const dataToSave = { ...locationData, visibility: 'connections' };

    const newStart = new Date(locationData.start_date);
    const newEnd = locationData.end_date ? new Date(locationData.end_date) : new Date('2099-12-31');

    // Check for date overlap — same-day transitions are fine (e.g. depart Madrid June 14, arrive Paris June 14)
    const overlapping = locations.find(loc => {
      const existingStart = new Date(loc.start_date);
      const existingEnd = loc.end_date ? new Date(loc.end_date) : new Date('2099-12-31');
      return newStart < existingEnd && newEnd > existingStart;
    });

    if (overlapping) {
      setOverlapError(overlapping);
      return;
    }

    createMutation.mutate(dataToSave);
  };

  const handleEdit = (location) => {
    setEditingLocation(location);
    setEditForm({
      city: location.city,
      country: location.country,
      state: location.state,
      state_code: location.state_code,
      country_code: location.country_code,
      start_date: location.start_date,
      end_date: location.end_date || '',
      coordinates: location.coordinates,
      description: location.description || '',
    });
  };

  const handleSaveEdit = () => {
    if (!editingLocation) return;
    const endDateChanged = (editForm.end_date || '') !== (editingLocation.end_date || '');
    updateMutation.mutate({
      id: editingLocation.id,
      data: {
        ...editForm,
        is_edited: true,
        // If the end date changed, allow end-of-trip reminders to fire again for the new date
        ...(endDateChanged ? { reminder_sent: false, reminder_pre_sent: false, reminder_followup_sent: false } : {}),
      },
    });
  };



  // The calendar used to be a view of this page; it's part of the Dashboard now.
  if (/[?&]view=calendar\b/.test(search)) {
    return <Navigate to="/Dashboard" replace />;
  }

  if (!isAuthChecked) {
    return null;
  }



  return (
    <div className={`${TABLE_PAGE_WIDTH} space-y-6`}>
      <GoogleCalendarCard
        locations={locations}
        onShareTrip={(trip) => updateMutation.mutate({ id: trip.id, data: { visibility: 'connections', needs_review: false } })}
        onDismissTrip={(trip) => deleteMutation.mutate(trip.id)}
      />

      {/* Toolbar: post a trip on the left, home base and CSV on the right, one
          row above the table. No "Trips" title: the nav already says where you are. */}
      <div className="flex items-center justify-between gap-1.5 md:gap-2">
        <LocationPostForm onSubmit={handlePost} isLoading={createMutation.isPending} className="min-w-0 flex-1 justify-start" />
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <HomeBaseSection user={user} onUpdate={() => waldo.auth.me().then(setUser)} compact />
          <CSVImportExport
            locations={locations}
            onImport={(data) => importMutation.mutateAsync(data)}
            isImporting={importMutation.isPending}
          />
        </div>
      </div>

      {/* Locations Table with Pull to Refresh */}
      <PullToRefresh
        enabled={!isLoading && locations.length > 0}
        onRefresh={async () => {
          await queryClient.invalidateQueries({ queryKey: ['myLocations'] });
        }}
      >
        {isLoading ? (
          <div className="text-center py-12 text-gray-500">{t('Loading...')}</div>
        ) : (
          <LocationsTable
            locations={locations}
            onEdit={handleEdit}
            onImageUpdate={(id, data) => updateMutation.mutate({ id, data })}
            deliverySummaries={delivery?.summaries}
            deliveryInsights={!!delivery?.insights}
            onOpenDelivery={setDeliveryTrip}
            proposed={calendarStatus?.last_summary?.proposed}
          />
        )}
      </PullToRefresh>

      <DeliveryReportDialog
        trip={deliveryTrip}
        open={!!deliveryTrip}
        onOpenChange={(open) => { if (!open) setDeliveryTrip(null); }}
      />

      {/* Edit Dialog */}
      <Dialog open={!!editingLocation} onOpenChange={() => setEditingLocation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Edit Location')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>{t('Location')}</Label>
              <LocationSearchInput
                defaultValue={`${editForm.city || ''}, ${editForm.country || ''}`}
                onSelect={(loc) => setEditForm({ 
                  ...editForm, 
                  city: loc.city, 
                  country: loc.country,
                  state: loc.state,
                  state_code: loc.state_code,
                  country_code: loc.country_code || editForm.country_code,
                  // If coordinates are returned, update them too, otherwise keep existing if any
                  coordinates: (loc.lat && loc.lng) ? { lat: loc.lat, lng: loc.lng } : editForm.coordinates
                })}
                className="w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('Start Date')}</Label>
                <Input
                  type="date"
                  value={editForm.start_date || ''}
                  onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                />
              </div>
              <div>
                <Label>{t('End Date')}</Label>
                <Input
                  type="date"
                  value={editForm.end_date || ''}
                  onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value })}
                />
              </div>
            </div>
            
            <div className="flex justify-between items-center pt-4">
              <Button 
                variant="ghost" 
                className="text-red-500 hover:text-red-600 hover:bg-red-50"
                onClick={() => setDeleteConfirm(true)}
              >
                <Trash2 className="w-4 h-4 me-2" />
                {t('Delete')}
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setEditingLocation(null)}>
                  {t('Cancel')}
                </Button>
                <Button 
                  onClick={handleSaveEdit}
                  className="bg-brand hover:bg-brand-dark"
                >
                  {t('Save Changes')}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Overlap Error Dialog */}
      <AlertDialog open={!!overlapError} onOpenChange={() => setOverlapError(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Date Overlap Detected')}</AlertDialogTitle>
            <AlertDialogDescription>
              {tx('These dates overlap with your existing trip to <0>{place}</0> ({start} – {end}). Please update the end date of that trip before adding a new one.', { place: `${overlapError?.city}, ${placeCountry(overlapError)}`, start: overlapError?.start_date, end: overlapError?.end_date || t('present') }, [<strong />])}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={() => setOverlapError(null)}>{t('Dismiss')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-brand hover:bg-brand-dark"
              onClick={() => {
                const conflict = overlapError;
                setOverlapError(null);
                handleEdit(conflict);
              }}
            >
              {t('Edit "{city}" end date', { city: overlapError?.city })}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete Location')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('Are you sure you want to delete {place}? This action cannot be undone.', { place: `${editingLocation?.city}, ${placeCountry(editingLocation)}` })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (editingLocation) {
                  deleteMutation.mutate(editingLocation.id);
                  setEditingLocation(null);
                }
                setDeleteConfirm(false);
              }}
              className="bg-[#ef4444] hover:bg-[#dc2626]"
            >
              {t('Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}