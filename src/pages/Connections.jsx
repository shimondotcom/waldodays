import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, UsersRound, Upload, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ConnectionsList from '../components/connections/ConnectionsList';
import GroupsGrid from '../components/connections/GroupsGrid';
import ContactImport from '../components/connections/ContactImport';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function Connections() {
  const [activeTab, setActiveTab] = useState('people');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [newConnectionEmail, setNewConnectionEmail] = useState('');
  const [newConnectionFirstName, setNewConnectionFirstName] = useState('');
  const [newConnectionLastName, setNewConnectionLastName] = useState('');
  const [newConnectionPhone, setNewConnectionPhone] = useState('');
  const [receivesSms, setReceivesSms] = useState(false);
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: connections = [] } = useQuery({
    queryKey: ['connections'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.Connection.filter({ user_id: u.id });
    },
    enabled: !!user,
  });

  const { data: groups = [] } = useQuery({
    queryKey: ['allGroups'],
    queryFn: () => base44.entities.Group.filter({ is_hidden: false }),
  });

  const { data: memberships = [] } = useQuery({
    queryKey: ['myMemberships'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.GroupMembership.filter({ user_id: u.id });
    },
    enabled: !!user,
  });

  const myGroups = React.useMemo(() => {
    const myGroupIds = memberships.map(m => m.group_id);
    return groups.filter(g => myGroupIds.includes(g.id));
  }, [groups, memberships]);

  const addConnectionMutation = useMutation({
    mutationFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.Connection.create({
        user_id: u.id,
        connected_user_email: newConnectionEmail,
        first_name: newConnectionFirstName,
        last_name: newConnectionLastName,
        mobile_phone: newConnectionPhone,
        receives_sms_updates: receivesSms,
        status: 'accepted',
        invited: false,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      setShowAddDialog(false);
      setNewConnectionEmail('');
      setNewConnectionFirstName('');
      setNewConnectionLastName('');
      setNewConnectionPhone('');
      setReceivesSms(false);
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async (contacts) => {
      const u = await base44.auth.me();
      const existingEmails = connections.map(c => c.connected_user_email);
      const newContacts = contacts.filter(c => !existingEmails.includes(c.email));
      
      if (newContacts.length === 0) return [];
      
      return base44.entities.Connection.bulkCreate(
        newContacts.map(contact => ({
          user_id: u.id,
          connected_user_email: contact.email,
          connected_user_name: contact.name,
          status: 'accepted',
          invited: false,
        }))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      setShowImportDialog(false);
    },
  });

  const createGroupMutation = useMutation({
    mutationFn: async (groupData) => {
      const u = await base44.auth.me();
      const group = await base44.entities.Group.create({
        ...groupData,
        owner_id: u.id,
        member_count: 1,
      });
      // Add creator as member
      await base44.entities.GroupMembership.create({
        group_id: group.id,
        user_id: u.id,
        user_email: u.email,
        user_name: u.full_name,
        role: 'owner',
        status: 'approved',
      });
      return group;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allGroups'] });
      queryClient.invalidateQueries({ queryKey: ['myMemberships'] });
    },
  });

  const joinGroupMutation = useMutation({
    mutationFn: async (groupId) => {
      const u = await base44.auth.me();
      return base44.entities.GroupMembership.create({
        group_id: groupId,
        user_id: u.id,
        user_email: u.email,
        user_name: u.full_name,
        role: 'member',
        status: 'approved',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myMemberships'] });
    },
  });

  const deleteConnectionMutation = useMutation({
    mutationFn: async (id) => {
      return base44.entities.Connection.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      toast.success("Connection removed");
    },
  });

  const tabs = [
    { id: 'people', label: 'People', icon: Users },
    { id: 'groups', label: 'Groups', icon: UsersRound },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      {/* Tabs */}
      <div className="flex items-center justify-center gap-8 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all border-b-2",
              activeTab === tab.id
                ? "text-[#E53935] border-[#E53935]"
                : "text-gray-500 border-transparent hover:text-gray-700"
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'people' && (
        <>
          <div className="flex justify-end gap-2 mb-4">
            <Button
              onClick={() => setShowImportDialog(true)}
              variant="outline"
              size="sm"
              className="gap-2"
            >
              <Upload className="w-4 h-4" />
              Import
            </Button>
            <Button
              onClick={() => setShowAddDialog(true)}
              size="sm"
              className="gap-2 bg-[#E53935] hover:bg-[#D32F2F]"
            >
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </div>
          <ConnectionsList 
            connections={connections}
            currentUserLocation={null}
            onDelete={(id) => deleteConnectionMutation.mutate(id)}
          />
        </>
      )}

      {activeTab === 'groups' && (
        <GroupsGrid 
          groups={groups}
          myGroups={myGroups}
          onCreateGroup={(data) => createGroupMutation.mutateAsync(data)}
          onJoinGroup={(groupId) => joinGroupMutation.mutateAsync(groupId)}
          isLoading={createGroupMutation.isPending || joinGroupMutation.isPending}
        />
      )}

      {/* Add Connection Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Connection</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  placeholder="John"
                  value={newConnectionFirstName}
                  onChange={(e) => setNewConnectionFirstName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  placeholder="Doe"
                  value={newConnectionLastName}
                  onChange={(e) => setNewConnectionLastName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Contact Methods (provide at least one)</Label>
              <div className="space-y-3 bg-gray-50 p-3 rounded-lg border border-gray-100">
                <div>
                  <Label htmlFor="email" className="text-xs text-gray-500">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="friend@example.com"
                    value={newConnectionEmail}
                    onChange={(e) => setNewConnectionEmail(e.target.value)}
                    className="mt-1 bg-white"
                  />
                </div>
                <div>
                  <Label htmlFor="phone" className="text-xs text-gray-500">Mobile Phone</Label>
                  <Input
                    id="phone"
                    placeholder="+1 (555) 000-0000"
                    value={newConnectionPhone}
                    onChange={(e) => setNewConnectionPhone(e.target.value)}
                    className="mt-1 bg-white"
                  />
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="sms-updates"
                checked={receivesSms}
                onCheckedChange={setReceivesSms}
              />
              <Label htmlFor="sms-updates">Receive text message updates</Label>
            </div>

            <Button
              onClick={() => addConnectionMutation.mutate()}
              disabled={(!newConnectionEmail && !newConnectionPhone) || addConnectionMutation.isPending}
              className="w-full bg-[#E53935] hover:bg-[#D32F2F]"
            >
              Add Contact
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Import Contacts Dialog */}
      <ContactImport
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onImport={(contacts) => bulkImportMutation.mutate(contacts)}
        isImporting={bulkImportMutation.isPending}
      />
    </div>
  );
}