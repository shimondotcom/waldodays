import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LogOut, Camera, Save, Loader2, Link, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import BillingSettings from '@/components/profile/BillingSettings';
import HomeBaseSection from '@/components/location/HomeBaseSection';

export default function Profile() {
  const [formData, setFormData] = useState({
    display_name: '',
    username: '',
  });
  const [usernameError, setUsernameError] = useState('');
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
        username: user.username || '',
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

  const handleUsernameChange = (val) => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    setFormData(f => ({ ...f, username: cleaned }));
    setUsernameError('');
  };

  const handleSave = () => {
    if (formData.username && formData.username.length < 3) {
      setUsernameError('Username must be at least 3 characters');
      return;
    }
    updateMutation.mutate(formData, {
      onError: (err) => {
        const msg = err?.response?.data?.error || err?.message || 'Failed to save';
        if (msg.includes('taken')) setUsernameError('Username is already taken');
      }
    });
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

  const handleDeleteAccount = async () => {
    try {
      await base44.functions.invoke('updateProfile', { delete_account: true });
      base44.auth.logout('/');
    } catch (err) {
      toast.error('Failed to delete account. Please contact support.');
    }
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
          <div className="flex items-center gap-4">
            <div className="relative flex-shrink-0">
              <Avatar className="w-16 h-16 sm:w-24 sm:h-24 border-4 border-white shadow-lg">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback className="bg-[#E53935] text-white text-xl sm:text-2xl">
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
            
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">{user?.display_name || user?.full_name || 'User'}</h2>
              <p className="text-gray-500 text-sm truncate">{user?.email}</p>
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
            <Label>Username</Label>
            <p className="text-xs text-gray-400 mb-1">Only lowercase letters, numbers, - and _</p>
            <div className="mt-1 border border-input rounded-md overflow-hidden focus-within:ring-1 focus-within:ring-ring">
              <div className="flex items-center border-b border-input bg-gray-50 px-3 py-1.5">
                <span className="text-gray-400 text-xs">waldo.community/u/</span>
                {formData.username && (
                  <a
                    href={`/u/${formData.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-gray-400 hover:text-[#E53935] transition-colors"
                    title="Preview profile URL"
                  >
                    <Link className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <input
                type="text"
                value={formData.username}
                onChange={(e) => handleUsernameChange(e.target.value)}
                placeholder="yourname"
                className="w-full px-3 py-2 text-sm outline-none bg-white"
              />
            </div>
            {usernameError && <p className="text-red-500 text-xs mt-1">{usernameError}</p>}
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

      {/* Home Base */}
      <HomeBaseSection user={user} onUpdate={() => queryClient.invalidateQueries({ queryKey: ['currentUser'] })} />

      {/* Billing */}
      <BillingSettings />

      {/* Logout & Account Deletion */}
      <Card>
        <CardContent className="pt-6 space-y-3">
          <Button
            variant="outline"
            onClick={handleLogout}
            className="w-full text-red-500 border-red-200 hover:bg-red-50"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="w-full text-gray-400 hover:text-red-600 hover:bg-red-50 text-sm">
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete your account and all your data including trips, connections, and photos. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAccount}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  Yes, delete my account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}