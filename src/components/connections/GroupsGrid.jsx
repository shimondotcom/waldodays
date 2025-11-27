import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Camera, X, Search } from "lucide-react";
import { base44 } from '@/api/base44Client';

export default function GroupsGrid({ 
  groups, 
  myGroups, 
  onCreateGroup, 
  onJoinGroup,
  isLoading 
}) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showExploreDialog, setShowExploreDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [newGroup, setNewGroup] = useState({
    name: '',
    group_type: 'other',
    bio: '',
    is_hidden: false,
    is_private: false,
    icon_url: '',
  });

  const handleCreateGroup = async () => {
    await onCreateGroup(newGroup);
    setShowCreateDialog(false);
    setNewGroup({
      name: '',
      group_type: 'other',
      bio: '',
      is_hidden: false,
      is_private: false,
      icon_url: '',
    });
  };

  const filteredGroups = groups.filter(g => 
    !g.is_hidden && 
    g.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div>
      {/* Actions */}
      <div className="flex justify-end gap-3 mb-6">
        <Button
          onClick={() => setShowCreateDialog(true)}
          variant="link"
          className="text-[#E53935] hover:text-[#D32F2F]"
        >
          Create +
        </Button>
        <Button
          onClick={() => setShowExploreDialog(true)}
          variant="link"
          className="text-[#E53935] hover:text-[#D32F2F]"
        >
          Explore 🔍
        </Button>
      </div>

      {/* Groups Grid */}
      {myGroups.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          You haven't joined any groups yet. Explore and join some!
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {myGroups.map((group) => (
            <div 
              key={group.id}
              className="bg-white rounded-xl border border-gray-100 p-4 text-center hover:shadow-lg transition-shadow cursor-pointer"
            >
              <div className="w-20 h-20 mx-auto mb-3 rounded-xl overflow-hidden bg-gray-100 flex items-center justify-center">
                {group.icon_url ? (
                  <img 
                    src={group.icon_url} 
                    alt={group.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl">🌍</span>
                )}
              </div>
              <div className="font-medium text-gray-900 text-sm truncate">
                {group.name}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Group Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create a group</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Image Upload */}
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-xl bg-gray-100 flex items-center justify-center cursor-pointer hover:bg-gray-200 transition-colors">
                <Camera className="w-8 h-8 text-gray-400" />
              </div>
            </div>
            <p className="text-center text-sm text-gray-500">Image</p>

            {/* Name */}
            <div>
              <Label>Name</Label>
              <Input
                placeholder="Enter a group name"
                value={newGroup.name}
                onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })}
              />
            </div>

            {/* Type */}
            <div>
              <Label>Group Type</Label>
              <Select 
                value={newGroup.group_type}
                onValueChange={(value) => setNewGroup({ ...newGroup, group_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="alumni">Alumni</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="social">Social</SelectItem>
                  <SelectItem value="travel">Travel</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Bio */}
            <div>
              <Label>Group Bio</Label>
              <Textarea
                placeholder="Enter a short description for this group."
                value={newGroup.bio}
                onChange={(e) => setNewGroup({ ...newGroup, bio: e.target.value })}
                className="h-20"
              />
            </div>

            {/* Toggles */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label className="text-sm">Is Hidden</Label>
                <span className="text-gray-400 text-xs">ⓘ</span>
              </div>
              <Switch
                checked={newGroup.is_hidden}
                onCheckedChange={(checked) => setNewGroup({ ...newGroup, is_hidden: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label className="text-sm">Is Private</Label>
                <span className="text-gray-400 text-xs">ⓘ</span>
              </div>
              <Switch
                checked={newGroup.is_private}
                onCheckedChange={(checked) => setNewGroup({ ...newGroup, is_private: checked })}
              />
            </div>

            {/* Create Button */}
            <Button
              onClick={handleCreateGroup}
              disabled={!newGroup.name || isLoading}
              className="w-full bg-[#E53935] hover:bg-[#D32F2F]"
            >
              Create
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Explore Groups Dialog */}
      <Dialog open={showExploreDialog} onOpenChange={setShowExploreDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Explore Groups</DialogTitle>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto">
              {filteredGroups.map((group) => (
                <div 
                  key={group.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-200 flex items-center justify-center">
                      {group.icon_url ? (
                        <img src={group.icon_url} alt={group.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>🌍</span>
                      )}
                    </div>
                    <span className="font-medium text-gray-900 truncate max-w-[180px]">
                      {group.name}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onJoinGroup(group.id)}
                    className="bg-[#E53935] hover:bg-[#D32F2F] text-white"
                  >
                    View Invite Page
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}