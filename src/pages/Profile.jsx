import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LogOut, Camera, Save, Loader2 } from 'lucide-react';
import { toast } from "sonner";

const VISIBILITY_OPTIONS = [
  { value: 'public', label: 'Public - Everyone can see' },
  { value: 'connections', label: 'Connections Only' },
  { value: 'private', label: 'Private - Only me' },
];

export default function Profile() {
  const [formData, setFormData] = useState({
    display_name: '',
    home_country: '',
    default_visibility: 'connections',
  });
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = React.useRef(null);
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  useEffect(() => {
    if (user) {
      setFormData({
        display_name: user.display_name || user.full_name || '',
        home_country: user.home_country || '',
        default_visibility: user.default_visibility || 'connections',
      });
    }
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('updateProfile', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      toast.success('Profile updated successfully');
    },
  });

  const handleSave = () => {
    updateMutation.mutate(formData);
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.functions.invoke('updateProfile', { avatar: file_url });
      await queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      toast.success('Profile picture updated');
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error('Failed to upload profile picture');
    } finally {
      setIsUploading(false);
    }
  };

  const handleLogout = () => {
    base44.auth.logout('/');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Profile Header */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-6">
            <div className="relative">
              <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback className="bg-[#E53935] text-white text-2xl">
                  {(user?.display_name || user?.full_name)?.charAt(0).toUpperCase() || '?'}
                </AvatarFallback>
              </Avatar>
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="absolute bottom-0 right-0 w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center border-2 border-white shadow hover:bg-gray-200 transition-colors"
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 text-gray-600 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4 text-gray-600" />
                )}
              </button>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleFileSelect}
              />
            </div>
            
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{user?.display_name || user?.full_name || 'User'}</h2>
              <p className="text-gray-500">{user?.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label>Display Name</Label>
            <Input
              value={formData.display_name}
              onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
              className="mt-1"
            />
          </div>

          <div>
            <Label>Home Country</Label>
            <Input
              placeholder="e.g., Israel, United States"
              value={formData.home_country}
              onChange={(e) => setFormData({ ...formData, home_country: e.target.value })}
              className="mt-1"
            />
            <p className="text-sm text-gray-500 mt-1">
              This helps calculate your residency status
            </p>
          </div>

          <div>
            <Label>Default Location Visibility</Label>
            <Select
              value={formData.default_visibility}
              onValueChange={(value) => setFormData({ ...formData, default_visibility: value })}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VISIBILITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            className="bg-[#E53935] hover:bg-[#D32F2F]"
          >
            <Save className="w-4 h-4 mr-2" />
            Save Changes
          </Button>
        </CardContent>
      </Card>

      {/* Logout */}
      <Card>
        <CardContent className="pt-6">
          <Button
            variant="outline"
            onClick={handleLogout}
            className="w-full text-red-500 border-red-200 hover:bg-red-50"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}