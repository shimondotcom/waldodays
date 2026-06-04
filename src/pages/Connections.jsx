import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Plus, Mail, Loader2, Sparkles, UserPlus, MapPin, CheckCircle, RefreshCw } from "lucide-react";
import RequestLocationDialog from '../components/connections/RequestLocationDialog';
import SetConnectionHomeBaseDialog from '../components/connections/SetConnectionHomeBaseDialog';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ConnectionsList from '../components/connections/ConnectionsList';
import PullToRefresh from '../components/ui/PullToRefresh';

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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';

export default function Connections() {

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [newConnectionEmail, setNewConnectionEmail] = useState('');
  const [newConnectionFirstName, setNewConnectionFirstName] = useState('');
  const [newConnectionLastName, setNewConnectionLastName] = useState('');
  const [newConnectionPhone, setNewConnectionPhone] = useState('');
  const [receivesSms, setReceivesSms] = useState(false);
  const [newConnectionVisibility, setNewConnectionVisibility] = useState('connections');
  const [showLimitDialog, setShowLimitDialog] = useState(false);
  
  // Edit state
  const [editingConnection, setEditingConnection] = useState(null);
  const [requestLocationConnection, setRequestLocationConnection] = useState(null);
  const [setHomeBaseConnection, setSetHomeBaseConnection] = useState(null);
  const [showRequestAllDialog, setShowRequestAllDialog] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    connected_user_email: '', // Add connected_user_email to editForm state
    mobile_phone: '',
    receives_sms_updates: false
  });

  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  // Use the new function to get connections with status
  const { data: connectionsData, isLoading } = useQuery({
    queryKey: ['connectionsWithStatus'],
    queryFn: async () => {
        const response = await base44.functions.invoke('getConnectionsWithStatus');
        return response.data.connections || [];
    },
    enabled: !!user,
  });

  const connections = connectionsData || [];

  const { data: suggestions = [] } = useQuery({
      queryKey: ['suggestedConnections'],
      queryFn: async () => {
          const res = await base44.functions.invoke('getSuggestedConnections');
          return res.data.suggestions || [];
      },
      enabled: !!user
  });

  // Also fetch pending count for the button
  const { data: pendingCount = 0 } = useQuery({
    queryKey: ['pendingCount'],
    queryFn: async () => {
       const u = await base44.auth.me();
       const pending = await base44.entities.Connection.filter({ user_id: u.id, invited: false });
       return pending.length;
    },
    enabled: !!user
  });

  const { data: subscriptionData } = useQuery({
    queryKey: ['subscriptionStatus'],
    queryFn: async () => {
      const res = await base44.functions.invoke('getSubscriptionStatus');
      return res.data;
    },
    enabled: !!user
  });

  const addConnectionMutation = useMutation({
    mutationFn: async () => {
      // Check connection limit: Free = 5, Pro/Trial = 150
      const hasActiveSubscription = subscriptionData?.status === 'active' || subscriptionData?.is_in_trial;
      const connectionLimit = hasActiveSubscription ? 150 : 5;
      if (connections.length >= connectionLimit) {
        throw new Error(hasActiveSubscription ? 'Pro plan limit (150) reached.' : `Free plan limit (${connectionLimit}) reached. Upgrade to Pro for up to 150 connections.`);
      }
      
      const { data } = await base44.functions.invoke('inviteUser', {
        email: newConnectionEmail,
        firstName: newConnectionFirstName,
        lastName: newConnectionLastName,
        mobilePhone: newConnectionPhone,
        receivesSms: receivesSms,
        visibility: newConnectionVisibility
      });
      
      if (data.error) {
          throw new Error(data.error);
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] }); // Updated query key
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] }); // Invalidate pending count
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
      // Check connection limit: Free = 5, Pro/Trial = 150
      const hasActiveSubscription = subscriptionData?.status === 'active' || subscriptionData?.is_in_trial;
      const connectionLimit = hasActiveSubscription ? 150 : 5;
      const currentConnections = queryClient.getQueryData(['connectionsWithStatus']) || [];
      if (currentConnections.length >= connectionLimit) {
        throw new Error(hasActiveSubscription ? 'Pro plan limit (150) reached.' : `Free plan limit (${connectionLimit}) reached.`);
      }
      
      const u = await base44.auth.me();
      // Ensure 'connections' is based on the updated data
      const existingEmails = currentConnections.map(c => c.connected_user_email);
      const newContacts = contacts.filter(c => !existingEmails.includes(c.email));
      
      if (newContacts.length === 0) return [];
      
      // For free users, also check if importing would exceed limit
      if (!hasActiveSubscription && currentConnections.length + newContacts.length > connectionLimit) {
        throw new Error(`You can only import ${connectionLimit - currentConnections.length} more connections on the free plan.`);
      }
      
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
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] }); // Updated query key
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] }); // Invalidate pending count
      setShowImportDialog(false);
      toast.success("Contacts imported successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to import contacts");
    }
  });



  const deleteConnectionMutation = useMutation({
    mutationFn: async (id) => {
      return base44.entities.Connection.delete(id);
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['connectionsWithStatus'] });
      const previous = queryClient.getQueryData(['connectionsWithStatus']);
      queryClient.setQueryData(['connectionsWithStatus'], (old) => 
        (old || []).filter(c => c.id !== id)
      );
      return { previous };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] });
      toast.success("Connection removed");
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(['connectionsWithStatus'], context.previous);
      toast.error(error.message || "Failed to remove connection");
    }
  });

  const updateConnectionMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      return base44.entities.Connection.update(id, data);
    },
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['connectionsWithStatus'] });
      const previous = queryClient.getQueryData(['connectionsWithStatus']);
      queryClient.setQueryData(['connectionsWithStatus'], (old) => 
        (old || []).map(c => c.id === id ? { ...c, ...data } : c)
      );
      return { previous };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] });
      setEditingConnection(null);
      toast.success("Connection updated");
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(['connectionsWithStatus'], context.previous);
      toast.error(error.message || "Failed to update connection");
    }
  });


  // inviteConnectionMutation and inviteAllMutation have been removed as per the instructions


  const handleEdit = (connection) => {
    setEditingConnection(connection);
    // Handle both processed connections (with connection_obj) and raw entities
    const sourceData = connection.connection_obj || connection;
    
    setEditForm({
      first_name: sourceData.first_name || '',
      last_name: sourceData.last_name || '',
      connected_user_email: sourceData.connected_user_email || connection.email || '',
      mobile_phone: sourceData.mobile_phone || connection.phone || '',
      receives_sms_updates: sourceData.receives_sms_updates || false
    });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex justify-end gap-2 mb-4 mt-6 flex-wrap">
            {pendingCount > 0 && (
                <Link to={createPageUrl('PendingInvites')}>
                    <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 text-blue-600 border-blue-200 hover:bg-blue-50"
                    >
                        <Mail className="w-4 h-4" />
                        Pending Invites ({pendingCount})
                    </Button>
                </Link>
            )}
            {connections.filter(c => c.email || c.connected_user_email).length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="gap-2 text-amber-700 border-amber-200 hover:bg-amber-50"
              onClick={() => setShowRequestAllDialog(true)}
            >
              <MapPin className="w-4 h-4" />
              Request Home Bases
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
              onClick={() => {
                const hasActiveSubscription = subscriptionData?.status === 'active' || subscriptionData?.is_in_trial;
                const connectionLimit = hasActiveSubscription ? 150 : 5;
                if (connections.length >= connectionLimit) {
                  setShowLimitDialog(true);
                } else {
                  setShowAddDialog(true);
                }
              }}
              size="sm"
              className="gap-2 bg-[#E53935] hover:bg-[#D32F2F]"
            >
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </div>
          {/* Suggestions */}
          {suggestions.length > 0 && (
              <div className="mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
                  <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-[#E53935]" />
                      Suggested for you
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {suggestions.map((person) => (
                          <Card key={person.email} className="overflow-hidden border-l-4 border-l-[#E53935]">
                              <CardContent className="p-4 flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                      <Avatar>
                                          <AvatarImage src={person.avatar} />
                                          <AvatarFallback>{person.name?.charAt(0)}</AvatarFallback>
                                      </Avatar>
                                      <div>
                                          <div className="font-medium text-gray-900">{person.name}</div>
                                          {person.mutual_count > 0 && (
                                              <div className="text-xs text-gray-500">
                                                  {person.mutual_count} mutual friends including {person.mutual_friends_names[0]}
                                              </div>
                                          )}
                                      </div>
                                  </div>
                                  <Button 
                                      size="sm" 
                                      variant="outline"
                                      className="text-[#E53935] border-red-100 hover:bg-red-50"
                                      onClick={() => {
                                          setNewConnectionEmail(person.email);
                                          setNewConnectionFirstName(person.name.split(' ')[0]);
                                          setNewConnectionLastName(person.name.split(' ').slice(1).join(' '));
                                          setShowAddDialog(true);
                                      }}
                                  >
                                      <UserPlus className="w-4 h-4" />
                                  </Button>
                              </CardContent>
                          </Card>
                      ))}
                  </div>
              </div>
          )}

          {/* Connections List with Pull to Refresh */}
          <PullToRefresh 
            enabled={!isLoading && connections.length > 0}
            onRefresh={async () => {
              await queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus', 'pendingCount'] });
            }}
          >
            <ConnectionsList 
              connections={connections}
              isLoading={isLoading}
              currentUserLocation={null}
              onDelete={(id) => deleteConnectionMutation.mutate(id)}
              onEdit={handleEdit}
              onInvite={null}
              onRequestLocation={(conn) => setRequestLocationConnection(conn)}
              onSetHomeBase={(conn) => setSetHomeBaseConnection(conn)}
              showStatus={true}
            />
          </PullToRefresh>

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

      {/* Set Home Base Manually */}
      <SetConnectionHomeBaseDialog
        key={setHomeBaseConnection?.id}
        open={!!setHomeBaseConnection}
        onOpenChange={(open) => !open && setSetHomeBaseConnection(null)}
        connection={setHomeBaseConnection}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
          toast.success('Home base saved!');
        }}
      />

      {/* Request Home Base (single contact) Dialog */}
      <RequestLocationDialog
        open={!!requestLocationConnection}
        onOpenChange={(open) => !open && setRequestLocationConnection(null)}
        connections={requestLocationConnection ? [requestLocationConnection] : []}
        preSelectedConnection={requestLocationConnection}
        onSuccess={() => {
          setRequestLocationConnection(null);
          toast.success('Home base request sent!');
        }}
      />

      {/* Request All Home Bases Dialog */}
      <RequestLocationDialog
        open={showRequestAllDialog}
        onOpenChange={setShowRequestAllDialog}
        connections={connections}
        isBulkRequest={true}
        onSuccess={() => {
          setShowRequestAllDialog(false);
          toast.success('Home base requests sent!');
        }}
      />

      {/* Import Contacts Dialog */}
      <ContactImport
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onImport={(contacts) => bulkImportMutation.mutate(contacts)}
        isImporting={bulkImportMutation.isPending}
      />

      {/* Connection Limit Dialog */}
      <Dialog open={showLimitDialog} onOpenChange={setShowLimitDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upgrade to Pro</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-600">
              You've reached the <strong>5 connection limit</strong> on the free plan. Start your free trial to unlock up to 150 connections and all premium features.
            </p>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-[#E53935]" />
                Up to 150 connections (5 on free plan)
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-[#E53935]" />
                Email arrival notifications
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-[#E53935]" />
                Twitter/X auto-sync
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-[#E53935]" />
                Embeddable widget for your website
              </li>
            </ul>
            <div className="flex gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowLimitDialog(false)} className="flex-1">
                Maybe Later
              </Button>
              <Button 
                onClick={() => {
                  setShowLimitDialog(false);
                  window.location.href = createPageUrl('Pricing');
                }}
                className="flex-1 bg-[#E53935] hover:bg-[#D32F2F]"
              >
                Start Free Trial
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}