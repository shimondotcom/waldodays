import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MapPin, Trash2, Edit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function Places() {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingPlace, setEditingPlace] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    city: '',
    country: '',
    notes: '',
  });
  const queryClient = useQueryClient();

  const { data: places = [], isLoading } = useQuery({
    queryKey: ['myPlaces'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Place.filter({ created_by: user.email }, '-created_date');
    },
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Place.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPlaces'] });
      setShowAddDialog(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Place.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPlaces'] });
      setEditingPlace(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Place.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPlaces'] });
    },
  });

  const resetForm = () => {
    setFormData({ name: '', city: '', country: '', notes: '' });
  };

  const handleSubmit = () => {
    if (editingPlace) {
      updateMutation.mutate({ id: editingPlace.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const openEditDialog = (place) => {
    setEditingPlace(place);
    setFormData({
      name: place.name,
      city: place.city,
      country: place.country,
      notes: place.notes || '',
    });
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Places</h1>
        <Button
          onClick={() => setShowAddDialog(true)}
          className="bg-[#E53935] hover:bg-[#D32F2F]"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Place
        </Button>
      </div>

      {/* Places Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-gray-500">Loading...</div>
      ) : places.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <MapPin className="w-12 h-12 mx-auto text-gray-300 mb-4" />
          <p>No saved places yet.</p>
          <p className="text-sm">Bookmark meaningful locations to build your world index!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {places.map((place) => (
            <div
              key={place.id}
              className="bg-white rounded-xl border border-gray-100 p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-red-50 rounded-lg flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-[#E53935]" />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditDialog(place)}
                    className="h-8 w-8 text-gray-400 hover:text-gray-600"
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteMutation.mutate(place.id)}
                    className="h-8 w-8 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              <h3 className="font-semibold text-gray-900 mb-1">{place.name}</h3>
              <p className="text-sm text-gray-500">{place.city}, {place.country}</p>
              {place.notes && (
                <p className="text-sm text-gray-600 mt-3 line-clamp-2">{place.notes}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog 
        open={showAddDialog || !!editingPlace} 
        onOpenChange={(open) => {
          if (!open) {
            setShowAddDialog(false);
            setEditingPlace(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingPlace ? 'Edit Place' : 'Add New Place'}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <Label>Name</Label>
              <Input
                placeholder="e.g., My Favorite Café"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>City</Label>
                <Input
                  placeholder="Tel Aviv"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
              </div>
              <div>
                <Label>Country</Label>
                <Input
                  placeholder="Israel"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                />
              </div>
            </div>
            
            <div>
              <Label>Notes (optional)</Label>
              <Textarea
                placeholder="What makes this place special?"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="h-24"
              />
            </div>
            
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || !formData.city || !formData.country}
              className="w-full bg-[#E53935] hover:bg-[#D32F2F]"
            >
              {editingPlace ? 'Save Changes' : 'Add Place'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}