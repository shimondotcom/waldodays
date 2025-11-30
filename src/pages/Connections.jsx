import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Plus, Mail, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ConnectionsList from '../components/connections/ConnectionsList';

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

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [newConnectionEmail, setNewConnectionEmail] = useState('');
  const [newConnectionFirstName, setNewConnectionFirstName] = useState('');
  const [newConnectionLastName, setNewConnectionLastName] = useState('');
  const [newConnectionPhone, setNewConnectionPhone] = useState('');
  const [receivesSms, setReceivesSms] = useState(false);
  
  // Edit state
  const [editingConnection, setEditingConnection] = useState(null);
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    mobile_phone: '',
    receives_sms_updates: false
  });

  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: connections = [], isLoading } = useQuery({
    queryKey: ['connections'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.Connection.filter({ user_id: u.id });
    },
    enabled: !!user,
  });



  const addConnectionMutation = useMutation({
    mutationFn: async () => {
      const { data } = await base44.functions.invoke('inviteUser', {
        email: newConnectionEmail,
        firstName: newConnectionFirstName,
        lastName: newConnectionLastName,
        mobilePhone: newConnectionPhone,
        receivesSms: receivesSms
      });
      
      if (data.error) {
          throw new Error(data.error);
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      setShowAddDialog(false);
      setNewConnectionEmail('');
      setNewConnectionFirstName('');
      setNewConnectionLastName('');
      setNewConnectionPhone('');
      setReceivesSms(false);
      
      if (data.emailSent) {
        toast.success("User invited successfully");
      } else {
        toast.warning(data.message || "Connection added, but invite email failed to send");
      }
    },
    onError: (error) => {
        toast.error(error.message || "Failed to invite user");
    }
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



  const deleteConnectionMutation = useMutation({
    mutationFn: async (id) => {
      return base44.entities.Connection.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      toast.success("Connection removed");
    },
  });

  const updateConnectionMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      return base44.entities.Connection.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      setEditingConnection(null);
      toast.success("Connection updated");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update connection");
    }
  });

  const inviteConnectionMutation = useMutation({
    mutationFn: async (connection) => {
      // Extract names if missing
      let firstName = connection.first_name;
      let lastName = connection.last_name;
      
      if (!firstName && !lastName && connection.connected_user_name) {
          const parts = connection.connected_user_name.trim().split(/\s+/);
          if (parts.length > 1) {
              firstName = parts[0];
              lastName = parts.slice(1).join(' ');
          } else {
              firstName = connection.connected_user_name;
          }
      }

      const { data } = await base44.functions.invoke('inviteUser', {
        email: connection.connected_user_email,
        firstName,
        lastName,
        mobilePhone: connection.mobile_phone,
        receivesSms: connection.receives_sms_updates
      });
      
      if (data.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      if (data.emailSent) {
        toast.success("Invitation sent successfully");
      } else {
        toast.warning("Invitation marked as sent, but email failed");
      }
    },
    onError: (error) => {
      toast.error("Failed to send invitation: " + error.message);
    }
  });

  const inviteAllMutation = useMutation({
    mutationFn: async (connectionsToInvite) => {
      let sentCount = 0;
      // Process sequentially to avoid rate limits
      for (const connection of connectionsToInvite) {
        try {
           let firstName = connection.first_name;
           let lastName = connection.last_name;
           
           if (!firstName && !lastName && connection.connected_user_name) {
               const parts = connection.connected_user_name.trim().split(/\s+/);
               if (parts.length > 1) {
                   firstName = parts[0];
                   lastName = parts.slice(1).join(' ');
               } else {
                   firstName = connection.connected_user_name;
               }
           }

           await base44.functions.invoke('inviteUser', {
             email: connection.connected_user_email,
             firstName,
             lastName,
             mobilePhone: connection.mobile_phone,
             receivesSms: connection.receives_sms_updates
           });
           sentCount++;
        } catch (e) {
          console.error("Failed to invite", connection.connected_user_email, e);
        }
      }
      return sentCount;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      toast.success(`Sent ${count} invitations`);
    }
  });

  const handleEdit = (connection) => {
    setEditingConnection(connection);
    setEditForm({
      first_name: connection.first_name || '',
      last_name: connection.last_name || '',
      connected_user_email: connection.connected_user_email || '',
      mobile_phone: connection.mobile_phone || '',
      receives_sms_updates: connection.receives_sms_updates || false
    });
  };

  const uninvitedCount = connections.filter(c => !c.invited && c.connected_user_email).length;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex justify-end gap-2 mb-4 mt-6">
            {uninvitedCount > 0 && (
              <Button
                onClick={() => inviteAllMutation.mutate(connections.filter(c => !c.invited && c.connected_user_email))}
                disabled={inviteAllMutation.isPending}
                variant="outline"
                size="sm"
                className="gap-2 text-blue-600 border-blue-200 hover:bg-blue-50 mr-2"
              >
                {inviteAllMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                Invite Pending ({uninvitedCount})
              </Button>
            )}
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
            isLoading={isLoading}
            currentUserLocation={null}
            onDelete={(id) => deleteConnectionMutation.mutate(id)}
            onEdit={handleEdit}
            onInvite={(c) => inviteConnectionMutation.mutate(c)}
          />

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

      {/* Edit Connection Dialog */}
      <Dialog open={!!editingConnection} onOpenChange={(open) => !open && setEditingConnection(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Connection</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-firstName">First Name</Label>
                <Input
                  id="edit-firstName"
                  value={editForm.first_name}
                  onChange={(e) => setEditForm({...editForm, first_name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-lastName">Last Name</Label>
                <Input
                  id="edit-lastName"
                  value={editForm.last_name}
                  onChange={(e) => setEditForm({...editForm, last_name: e.target.value})}
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email Address</Label>
              <Input
                id="edit-email"
                value={editForm.connected_user_email}
                onChange={(e) => setEditForm({...editForm, connected_user_email: e.target.value})}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-phone">Mobile Phone</Label>
              <Input
                id="edit-phone"
                value={editForm.mobile_phone}
                onChange={(e) => setEditForm({...editForm, mobile_phone: e.target.value})}
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="edit-sms-updates"
                checked={editForm.receives_sms_updates}
                onCheckedChange={(checked) => setEditForm({...editForm, receives_sms_updates: checked})}
              />
              <Label htmlFor="edit-sms-updates">Receive text message updates</Label>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setEditingConnection(null)}>Cancel</Button>
              <Button
                onClick={() => updateConnectionMutation.mutate({ id: editingConnection.id, data: editForm })}
                disabled={updateConnectionMutation.isPending}
                className="bg-[#E53935] hover:bg-[#D32F2F]"
              >
                Save Changes
              </Button>
            </div>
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