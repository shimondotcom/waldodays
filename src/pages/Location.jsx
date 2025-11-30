import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import LocationPostForm from '../components/location/LocationPostForm';
import LocationSearchInput from '../components/location/LocationSearchInput';
import LocationsTable from '../components/location/LocationsTable';
import LocationTabs from '../components/location/LocationTabs';
import ResidencyCalendar from '../components/residency/ResidencyCalendar';
import OnboardingFlow from '../components/onboarding/OnboardingFlow';
import CSVImportExport from '../components/location/CSVImportExport';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format, parseISO } from 'date-fns';

export default function Location() {
  const [activeTab, setActiveTab] = useState('location');
  const [residencyView, setResidencyView] = useState('global');
  const [editingLocation, setEditingLocation] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [user, setUser] = useState(null);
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
      if (!userData.onboarding_complete) {
        setShowOnboarding(true);
      }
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
          is_edited: true 
        },
      });
    } else {
      createMutation.mutate(locationData);
    }
  };

  const handleEdit = (location) => {
    setEditingLocation(location);
    setEditForm({
      city: location.city,
      country: location.country,
      start_date: location.start_date,
      end_date: location.end_date || '',
    });
  };

  const handleSaveEdit = () => {
    updateMutation.mutate({
      id: editingLocation.id,
      data: { ...editForm, is_edited: true },
    });
  };



  if (!isAuthChecked) {
    return null;
  }

  if (showOnboarding) {
    return (
      <OnboardingFlow 
        onComplete={() => {
          setShowOnboarding(false);
          queryClient.invalidateQueries({ queryKey: ['myLocations'] });
        }} 
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Tabs - Desktop with profile, Mobile separate */}
      <LocationTabs activeTab={activeTab} onTabChange={setActiveTab} user={user} />

      {/* Mobile Tabs Only */}
      <div className="md:hidden flex items-center justify-center gap-8">
        <button
          onClick={() => setActiveTab('location')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all border-b-2 ${
            activeTab === 'location'
              ? "text-[#E53935] border-[#E53935]"
              : "text-gray-500 border-transparent hover:text-gray-700"
          }`}
        >
          Location
        </button>
        <button
          onClick={() => setActiveTab('residency')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all border-b-2 ${
            activeTab === 'residency'
              ? "text-[#E53935] border-[#E53935]"
              : "text-gray-500 border-transparent hover:text-gray-700"
          }`}
        >
          Residency
        </button>
      </div>

      {/* Post Form */}
      <LocationPostForm onSubmit={handlePost} isLoading={createMutation.isPending} />

      {activeTab === 'location' && (
        <>
          {/* Title & Actions */}
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">My Locations</h2>
            <CSVImportExport 
              locations={locations}
              onImport={(data) => importMutation.mutateAsync(data)}
              isImporting={importMutation.isPending}
            />
          </div>

          {/* Locations Table */}
          {isLoading ? (
            <div className="text-center py-12 text-gray-500">Loading...</div>
          ) : (
            <LocationsTable 
              locations={locations} 
              onEdit={handleEdit}
              onDelete={(loc) => deleteMutation.mutate(loc.id)}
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
            <div>
              <Label>Location</Label>
              <LocationSearchInput
                defaultValue={`${editForm.city || ''}, ${editForm.country || ''}`}
                onSelect={(loc) => setEditForm({ 
                  ...editForm, 
                  city: loc.city, 
                  country: loc.country,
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
            <div className="flex justify-end gap-2 pt-4">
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
        </DialogContent>
      </Dialog>
    </div>
  );
}