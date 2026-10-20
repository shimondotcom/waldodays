import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import LocationPostForm from '../components/location/LocationPostForm';
import LocationSearchInput from '../components/location/LocationSearchInput';
import LocationsTable from '../components/location/LocationsTable';
import LocationTabs from '../components/location/LocationTabs';
import ResidencyCalendar from '../components/residency/ResidencyCalendar';
import TutorialModal from '../components/onboarding/TutorialModal';
import CSVImportExport from '../components/location/CSVImportExport';
import HomeBaseSection from '../components/location/HomeBaseSection';
import CalendarSyncCard from '../components/location/CalendarSyncCard';
import PullToRefresh from '../components/ui/PullToRefresh';
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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
import { format, parseISO } from 'date-fns';
import { Trash2, Share2, Copy, CheckCircle, RefreshCw } from "lucide-react";

export default function Location() {
  const [activeTab, setActiveTab] = useState('location');
  const [residencyView, setResidencyView] = useState('global');
  const [editingLocation, setEditingLocation] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [overlapError, setOverlapError] = useState(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const checkAuth = async () => {
      const isAuth = await base44.auth.isAuthenticated();
      if (!isAuth) {
        window.location.replace(createPageUrl('Home'));
        return;
      }
      const userData = await base44.auth.me();
      setUser(userData);
      setIsAuthChecked(true);
      if (!userData.has_seen_tutorial) {
        setShowTutorial(true);
      }
    };
    checkAuth();
  }, []);

  const { data: locations = [], isLoading } = useQuery({
    queryKey: ['myLocations'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.LocationEvent.filter(
        { created_by: user.email },
        '-start_date'
      );
    },
    staleTime: 0,
  });

  // Real-time subscription: keep data fresh when changes come from other tabs or automations
  useEffect(() => {
    const unsubscribe = base44.entities.LocationEvent.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ['myLocations'] });
    });
    return unsubscribe;
  }, []);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.LocationEvent.create(data),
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
    mutationFn: ({ id, data }) => base44.entities.LocationEvent.update(id, data),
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
    mutationFn: (id) => base44.entities.LocationEvent.delete(id),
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
    mutationFn: (data) => base44.entities.LocationEvent.bulkCreate(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
  });

  const handlePost = async (locationData) => {
    const dataToSave = { ...locationData, visibility: 'public' };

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
        ...(endDateChanged ? { reminder_sent: false, reminder_pre_sent: false } : {}),
      },
    });
  };



  if (!isAuthChecked) {
    return null;
  }



  const handleCloseTutorial = async () => {
    setShowTutorial(false);
    await base44.auth.updateMe({ has_seen_tutorial: true });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {showTutorial && <TutorialModal onClose={handleCloseTutorial} />}
      {/* Tabs */}
      <LocationTabs activeTab={activeTab} onTabChange={setActiveTab} user={user} />

      {/* Post Form */}
      <LocationPostForm onSubmit={handlePost} isLoading={createMutation.isPending} />

      {activeTab === 'location' && (
        <>
          {/* Google Calendar sync */}
          <CalendarSyncCard
            onSynced={() => queryClient.invalidateQueries({ queryKey: ['myLocations'] })}
          />

          {/* Title & Actions */}
          <div className="relative flex items-center justify-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">My Locations</h2>
            <div className="absolute right-0 flex items-center gap-2">
              <HomeBaseSection user={user} onUpdate={() => base44.auth.me().then(setUser)} compact />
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
              <div className="text-center py-12 text-gray-500">Loading...</div>
            ) : (
              <LocationsTable 
                locations={locations} 
                onEdit={handleEdit}
                onImageUpdate={(id, data) => updateMutation.mutate({ id, data })}
              />
            )}
          </PullToRefresh>
        </>
      )}

      {activeTab === 'residency' && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 text-center">Your Calendar</h2>

          {/* View Toggle */}
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setResidencyView('global')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                residencyView === 'global' 
                  ? 'bg-[#E53935] text-white' 
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              🌍 Global
            </button>
            <button
              onClick={() => setResidencyView('us')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                residencyView === 'us' 
                  ? 'bg-[#E53935] text-white' 
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              🇺🇸 US
            </button>
          </div>

          <ResidencyCalendar locations={locations} view={residencyView} />
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingLocation} onOpenChange={() => setEditingLocation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Location</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Location</Label>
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
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={editForm.start_date || ''}
                  onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                />
              </div>
              <div>
                <Label>End Date</Label>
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
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setEditingLocation(null)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleSaveEdit}
                  className="bg-[#E53935] hover:bg-[#D32F2F]"
                >
                  Save Changes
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
            <AlertDialogTitle>Date Overlap Detected</AlertDialogTitle>
            <AlertDialogDescription>
              These dates overlap with your existing trip to <strong>{overlapError?.city}, {overlapError?.country}</strong> ({overlapError?.start_date} – {overlapError?.end_date || 'present'}).{'\n\n'}
              Please update the end date of that trip before adding a new one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={() => setOverlapError(null)}>Dismiss</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#E53935] hover:bg-[#D32F2F]"
              onClick={() => {
                const conflict = overlapError;
                setOverlapError(null);
                handleEdit(conflict);
              }}
            >
              Edit "{overlapError?.city}" end date
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Location</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {editingLocation?.city}, {editingLocation?.country}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (editingLocation) {
                  deleteMutation.mutate(editingLocation.id);
                  setEditingLocation(null);
                }
                setDeleteConfirm(false);
              }}
              className="bg-red-500 hover:bg-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}