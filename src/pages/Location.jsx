import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import LocationPostForm from '../components/location/LocationPostForm';
import LocationSearchInput from '../components/location/LocationSearchInput';
import LocationsTable from '../components/location/LocationsTable';
import LocationTabs from '../components/location/LocationTabs';
import ResidencyCalendar from '../components/residency/ResidencyCalendar';
// OnboardingFlow removed
import CSVImportExport from '../components/location/CSVImportExport';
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
import { Trash2, Lock, Globe } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

export default function Location() {
  const [activeTab, setActiveTab] = useState('location');
  const [residencyView, setResidencyView] = useState('global');
  const [editingLocation, setEditingLocation] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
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
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.LocationEvent.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.LocationEvent.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myLocations'] });
      setEditingLocation(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.LocationEvent.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
  });

  const importMutation = useMutation({
    mutationFn: (data) => base44.entities.LocationEvent.bulkCreate(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myLocations'] }),
  });

  const handlePost = async (locationData) => {
    // Force private visibility initially
    const dataToSave = { ...locationData, visibility: 'private' };

    // Check for existing location in same city with overlapping dates (not adjacent)
    const existingInCity = locations.find(loc => {
      if (loc.city.toLowerCase() !== locationData.city.toLowerCase()) return false;
      
      const newStart = new Date(locationData.start_date);
      const newEnd = locationData.end_date ? new Date(locationData.end_date) : new Date('2099-12-31');
      const existingStart = new Date(loc.start_date);
      const existingEnd = loc.end_date ? new Date(loc.end_date) : new Date('2099-12-31');
      
      // Check if dates actually overlap (not just adjacent)
      const overlaps = newStart <= existingEnd && newEnd >= existingStart;
      return overlaps;
    });

    if (existingInCity) {
      // Merge: extend the date range
      const existingStart = new Date(existingInCity.start_date);
      const existingEnd = existingInCity.end_date ? new Date(existingInCity.end_date) : null;
      const newStart = new Date(locationData.start_date);
      const newEnd = locationData.end_date ? new Date(locationData.end_date) : null;

      const mergedStart = newStart < existingStart ? locationData.start_date : existingInCity.start_date;
      const mergedEnd = (!existingEnd && !newEnd) ? null : 
                        (!existingEnd) ? locationData.end_date :
                        (!newEnd) ? null :
                        (newEnd > existingEnd ? locationData.end_date : existingInCity.end_date);

      updateMutation.mutate({
        id: existingInCity.id,
        data: { 
          ...existingInCity,
          start_date: mergedStart, 
          end_date: mergedEnd,
          description: locationData.description || existingInCity.description, // Update description if provided
          is_edited: true 
        },
      });
    } else {
      createMutation.mutate(dataToSave);
    }
  };

  const handleEdit = (location) => {
    setEditingLocation(location);
    setEditForm({
      city: location.city,
      country: location.country,
      state: location.state,
      state_code: location.state_code,
      start_date: location.start_date,
      end_date: location.end_date || '',
      coordinates: location.coordinates,
      description: location.description || '',
    });
  };

  const handleSaveEdit = () => {
    if (!editingLocation) return;
    updateMutation.mutate({
      id: editingLocation.id,
      data: { ...editForm, is_edited: true },
    });
  };



  if (!isAuthChecked) {
    return null;
  }



  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Tabs */}
      <LocationTabs activeTab={activeTab} onTabChange={setActiveTab} user={user} />

      {/* Post Form */}
      <LocationPostForm onSubmit={handlePost} isLoading={createMutation.isPending} />

      {activeTab === 'location' && (
        <>
          {/* Title & Actions */}
          <div className="relative flex items-center justify-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">My Locations</h2>
            <div className="absolute right-0">
              <CSVImportExport 
                locations={locations}
                onImport={(data) => importMutation.mutateAsync(data)}
                isImporting={importMutation.isPending}
              />
            </div>
          </div>

          {/* Locations Table */}
          {isLoading ? (
            <div className="text-center py-12 text-gray-500">Loading...</div>
          ) : (
            <LocationsTable 
              locations={locations} 
              onEdit={handleEdit}
              onImageUpdate={(id, data) => updateMutation.mutate({ id, data })}
              onShare={(loc) => {
                // Share Logic: Update visibility to 'connections' AND trigger notification
                updateMutation.mutate({ 
                    id: loc.id, 
                    data: { visibility: 'connections' } 
                }, {
                    onSuccess: () => {
                        // Trigger notifications explicitly
                        base44.functions.invoke('sendLocationNotifications', { locationEventId: loc.id });
                    }
                });
              }}
            />
          )}
        </>
      )}

      {activeTab === 'residency' && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 text-center">Residency Calendar</h2>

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

      {activeTab === 'share' && (
        <div className="text-center py-12 text-gray-500">
          Share settings coming soon...
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingLocation} onOpenChange={() => setEditingLocation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Location</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
             <div className="flex justify-end">
                {editingLocation?.visibility === 'private' ? (
                  <div className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Private
                  </div>
                ) : (
                  <div className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded-full flex items-center gap-1">
                     <Globe className="w-3 h-3" /> Shared
                  </div>
                )}
             </div>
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
            <div>
              <Label>Journal / Description</Label>
              <Textarea
                value={editForm.description || ''}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="h-24"
                placeholder="Add notes about your trip..."
              />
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