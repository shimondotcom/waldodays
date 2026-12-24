import { useEffect, useState } from 'react';
import { supabase, waldo } from '@/api/waldoClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { connectionsWithStatusQuery } from '@/lib/connectionsQuery';
import { Upload, Plus, Mail, Loader2, Sparkles, UserPlus, Users, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import ConnectionsList from '../components/connections/ConnectionsList';
import PullToRefresh from '../components/ui/PullToRefresh';

import ContactImport from '../components/connections/ContactImport';
import ContactPicker from '../components/connections/ContactPicker';
import { CONTACT_EMAILS_ENABLED } from '../../supabase/functions/_shared/plans.js';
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
import { Link } from 'react-router-dom';
import { FREE_CONNECTION_LIMIT, MAX_CONNECTIONS, connectionLimit, peopleCeiling, isMaxConnectionsError, isPlanLimitError, maxConnectionsToast, planLimitToast } from '@/lib/billing';
import { TABLE_PAGE_WIDTH } from '@/lib/pageWidth';
import { formatNumber, t, tn } from '@/lib/i18n';
import { rich, tx } from '@/lib/i18nRich';


export default function Connections() {

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  // Import (step 1) saves contacts; the picker (step 2) is where you choose who to add.
  const [showPicker, setShowPicker] = useState(false);
  const [justImported, setJustImported] = useState(null);

  const openPickerAfterImport = (count) => {
    setShowImportDialog(false);
    if (!count) {
      toast.info(t('No contacts with email addresses were found.'));
      return;
    }
    setJustImported(count);
    setShowPicker(true);
  };

  // Back from Google Contacts (GoogleCallback.jsx saved them and left the count here).
  useEffect(() => {
    const raw = sessionStorage.getItem('waldo_contacts_imported');
    if (raw === null) return;
    sessionStorage.removeItem('waldo_contacts_imported');
    openPickerAfterImport(Number(raw) || 0);
  }, []);
  const [newConnectionEmail, setNewConnectionEmail] = useState('');
  const [newConnectionFirstName, setNewConnectionFirstName] = useState('');
  const [newConnectionLastName, setNewConnectionLastName] = useState('');
  const [newConnectionPhone, setNewConnectionPhone] = useState('');
  const [receivesSms, setReceivesSms] = useState(false);
  const [newConnectionVisibility, setNewConnectionVisibility] = useState('connections');
  
  // Edit state
  const [editingConnection, setEditingConnection] = useState(null);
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
    queryFn: () => waldo.auth.me(),
  });

  // Not gated on `user`: waiting for it first made the list load in series.
  const { data: connectionsData, isLoading } = useQuery(connectionsWithStatusQuery);

  const connections = connectionsData || [];

  // People Waldo can't email (bounced or reported spam): counted, with a filter
  // to fix or remove them in one place.
  const isUnreachable = (c) => ['bounced', 'complained'].includes((c.connection_obj || c).email_status);
  const unreachableCount = connections.filter(isUnreachable).length;
  const [onlyUnreachable, setOnlyUnreachable] = useState(false);
  const listed = onlyUnreachable && unreachableCount > 0 ? connections.filter(isUnreachable) : connections;

  // New users: once they've added people, point them to their first update.
  const { data: hasPosted = true } = useQuery({
    queryKey: ['hasPosted', user?.id],
    queryFn: async () => {
      const { count, error } = await supabase.from('posts').select('id', { count: 'exact', head: true }).eq('created_by_id', user.id).is('deleted_at', null);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
    enabled: !!user?.id,
  });

  // Contacts you've imported (Google or a file): saved for Add from contacts.
  const { data: savedContacts } = useQuery({
    queryKey: ['savedContacts'],
    queryFn: async () => {
      const { data } = await waldo.functions.invoke('googleContacts', { action: 'list' });
      return { contacts: data.contacts || [], imports: data.imports || {}, google_accounts: data.google_accounts || [] };
    },
    enabled: !!user,
  });
  const importedContacts = savedContacts?.contacts || [];
  // People you share with (connections you added; not people who share with you).
  const ownConnectionCount = connections.filter(c => !String(c.id).startsWith('incoming_')).length;
  // Emails of people you already share with: shown as "Added" in the import picker.
  const ownConnectionEmails = new Set(
    connections.filter(c => !String(c.id).startsWith('incoming_'))
      .map(c => (c.connected_user_email || c.email || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const { data: suggestions = [] } = useQuery({
      queryKey: ['suggestedConnections'],
      queryFn: async () => {
          const res = await waldo.functions.invoke('getSuggestedConnections');
          return res.data.suggestions || [];
      },
      enabled: !!user
  });

  // Also fetch pending count for the button
  const { data: pendingCount = 0 } = useQuery({
    queryKey: ['pendingCount'],
    queryFn: () => waldo.entities.Connection.count({ user_id: user.id, invited: false }),
    enabled: !!user
  });

  const addConnectionMutation = useMutation({
    mutationFn: async () => {
      const { data } = await waldo.functions.invoke('inviteUser', {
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
        toast.success(t('User invited successfully'));
      } else if (data.emailsOff) {
        toast.success(t('Added'));
      } else {
        toast.warning(data.message || t('Connection added, but invite email failed to send'));
      }
    },
    onError: (error) => {
        if (isPlanLimitError(error)) planLimitToast();
        else if (isMaxConnectionsError(error)) maxConnectionsToast(error);
        else toast.error(error.message || t('Failed to invite user'));
    }
  });

  // Invite people one at a time through inviteUser, the same path as "Add":
  // the connection is saved as invited (so it shows in the list) and they get the invite email.
  const inviteMany = async (people) => {
    let sent = 0, emailFailed = 0, unreachable = 0, failed = 0, emailsOff = false;
    for (const p of people) {
      try {
        const { data } = await waldo.functions.invoke('inviteUser', {
          email: p.email,
          firstName: p.firstName,
          lastName: p.lastName,
          visibility: newConnectionVisibility,
        });
        if (data?.error) throw new Error(data.error);
        if (data?.emailsOff) { emailsOff = true; sent++; } else if (data?.emailSent) sent++; else if (data?.unreachable) unreachable++; else emailFailed++;
      } catch (e) {
        if (isPlanLimitError(e) || isMaxConnectionsError(e)) throw e;
        failed++;
      }
    }
    return { sent, emailFailed, unreachable, failed, total: people.length, emailsOff };
  };

  const reportInvites = ({ sent, emailFailed, unreachable = 0, failed, total, emailsOff = false }) => {
    if (total === 0) return toast.info(t('Those contacts are already in your connections.'));
    if (failed === 0 && emailFailed === 0 && unreachable === 0) return toast.success(emailsOff
      ? tn(sent, 'Added {n} person', 'Added {n} people')
      : tn(sent, 'Added and invited {n} person', 'Added and invited {n} people'));
    const parts = [t('Added {n} of {total}', { n: total - failed, total })];
    if (emailFailed) parts.push(tn(emailFailed, '{n} invite email failed to send', '{n} invite emails failed to send'));
    if (unreachable) parts.push(t('{n} can\'t be emailed (bounced before)', { n: unreachable }));
    if (failed) parts.push(t('{n} couldn\'t be added', { n: failed }));
    toast.warning(parts.join(' · '));
  };

  const splitName = (name = '') => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') };
  };

  const bulkImportMutation = useMutation({
    mutationFn: async (contacts) => {
      const u = await waldo.auth.me();
      // Check against every connection you own, including uninvited ones the list doesn't show.
      const own = await waldo.entities.Connection.filter({ user_id: u.id });
      const existing = new Set(own.filter(c => c.invited).map(c => (c.connected_user_email || '').toLowerCase()));
      const seen = new Set();
      let newContacts = contacts.filter(c => {
        const e = (c.email || '').trim().toLowerCase();
        if (!e || existing.has(e) || seen.has(e)) return false;
        seen.add(e);
        return true;
      });

      if (newContacts.length === 0) return { sent: 0, emailFailed: 0, failed: 0, total: 0 };

      // Import as many as fit under the hard ceiling (every plan)...
      const ceiling = peopleCeiling(u);
      const hardRoom = Math.max(0, ceiling - ownConnectionCount);
      if (newContacts.length > hardRoom) {
        if (hardRoom === 0) throw new Error(`You can share with up to ${ceiling} people.`);
        toast.info(t('Added the first {hardRoom}. You can share with up to {ceiling} people.', { hardRoom, ceiling: formatNumber(ceiling) }));
        newContacts = newContacts.slice(0, hardRoom);
      }
      // ...and, once billing is on, under the Free plan's limit.
      const limit = connectionLimit(u);
      if (limit < ceiling) {
        const room = Math.max(0, limit - ownConnectionCount);
        if (newContacts.length > room) {
          if (room === 0) throw Object.assign(new Error('Free plan includes up to'), { planLimit: true });
          toast.info(t('Added the first {room}. The Free plan includes up to {limit} people.', { room, limit }));
          newContacts = newContacts.slice(0, room);
        }
      }

      return inviteMany(newContacts.map(c => ({ email: c.email.trim(), ...splitName(c.name) })));
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] });
      setShowPicker(false);
      reportInvites(result);
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] });
      if (isPlanLimitError(error)) planLimitToast();
      else if (isMaxConnectionsError(error)) maxConnectionsToast(error);
      else toast.error(error.message || t('Failed to import contacts'));
    }
  });

  // Contacts saved by the old import as uninvited: hidden from the list. Invite them now.
  const sendPendingInvitesMutation = useMutation({
    mutationFn: async () => {
      const pending = await waldo.entities.Connection.filter({ user_id: user.id, invited: false });
      const invitedEmails = new Set(
        (await waldo.entities.Connection.filter({ user_id: user.id, invited: true }))
          .map(c => (c.connected_user_email || '').toLowerCase())
      );
      const byEmail = new Map();
      const dupes = [];
      for (const c of pending) {
        const e = (c.connected_user_email || '').trim().toLowerCase();
        if (!e || invitedEmails.has(e) || byEmail.has(e)) { dupes.push(c.id); continue; }
        byEmail.set(e, c);
      }
      // Remove duplicate rows first so inviteUser updates the one remaining row per email.
      for (const id of dupes) await waldo.entities.Connection.delete(id);
      return inviteMany([...byEmail.values()].map(c => ({
        email: c.connected_user_email.trim(),
        ...(c.first_name ? { firstName: c.first_name, lastName: c.last_name || '' } : splitName(c.connected_user_name)),
      })));
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] });
      reportInvites(result);
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingCount'] });
      if (isPlanLimitError(error)) planLimitToast();
      else if (isMaxConnectionsError(error)) maxConnectionsToast(error);
      else toast.error(error.message || t('Failed to send invites'));
    }
  });

  const deleteConnectionMutation = useMutation({
    mutationFn: async (id) => {
      return waldo.entities.Connection.delete(id);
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
      toast.success(t('Connection removed'));
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(['connectionsWithStatus'], context.previous);
      toast.error(error.message || t('Failed to remove connection'));
    }
  });

  const updateConnectionMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      return waldo.entities.Connection.update(id, data);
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
      toast.success(t('Connection updated'));
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(['connectionsWithStatus'], context.previous);
      toast.error(error.message || t('Failed to update connection'));
    }
  });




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
    <div className={TABLE_PAGE_WIDTH}>
      {/* Toolbar: Add, a menu of the ways to add people, on the right. No
          "People" title: the nav already says where you are. */}
      <div className="mb-4 flex flex-wrap items-center justify-end gap-x-2 gap-y-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="h-10 gap-1.5 rounded-full ps-4 pe-3.5 bg-brand hover:bg-brand-dark">
              <Plus className="w-4 h-4" />
              {t('Add')}
              <ChevronDown className="w-4 h-4 opacity-80" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 p-1.5">
            <AddMenuItem icon={UserPlus} title={t('Add a person')} hint={t('Type in a name and email')} onSelect={() => setShowAddDialog(true)} />
            <AddMenuItem icon={Upload} title={t('Import contacts')} hint={t('From Google, your phone or a file')} onSelect={() => setShowImportDialog(true)} />
            {importedContacts.length > 0 && (
              <AddMenuItem icon={Users} title={t('Add from contacts')} hint={t('Choose from {n} imported', { n: importedContacts.length })} onSelect={() => { setJustImported(null); setShowPicker(true); }} />
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {pendingCount > 0 && (
          <div className="w-full sm:w-auto sm:basis-full flex flex-col sm:flex-row sm:justify-end gap-2 empty:hidden">
            {pendingCount > 0 && (
              <Button
                variant="outline"
                className="h-10 w-full sm:w-auto gap-2 rounded-full text-blue-600 border-blue-200 hover:bg-blue-50"
                disabled={sendPendingInvitesMutation.isPending}
                onClick={() => sendPendingInvitesMutation.mutate()}
              >
                {sendPendingInvitesMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                {tn(pendingCount, 'Send {n} pending invite', 'Send {n} pending invites')}
              </Button>
            )}
          </div>
        )}
      </div>
      {user && connectionLimit(user) < MAX_CONNECTIONS && ownConnectionCount >= FREE_CONNECTION_LIMIT * 0.7 && (
        <Link to="/pricing" className="mb-4 block text-xs text-gray-500 hover:text-ink">
          {tx('{n} of {limit} people on Free · <0>Share with up to {max} on Plus</0>', { n: Math.min(ownConnectionCount, FREE_CONNECTION_LIMIT), limit: FREE_CONNECTION_LIMIT, max: MAX_CONNECTIONS }, [<span className="text-brand font-medium" />])}
        </Link>
      )}
      {CONTACT_EMAILS_ENABLED && !hasPosted && ownConnectionCount > 0 && (
        <Link
          to="/Updates?compose=1"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-brand/5 px-4 py-3 text-sm hover:bg-brand/10 transition-colors"
        >
          <span>
            <span className="font-medium text-ink">{t('Next: share your first update.')}</span>{' '}
            <span className="text-gray-600">{tn(ownConnectionCount, 'A few photos and a line or two, to the {n} person you’ve added.', 'A few photos and a line or two, to all {n} people you’ve added.')}</span>
          </span>
          <span className="shrink-0 font-medium text-brand">{t('New update →')}</span>
        </Link>
      )}
          {/* Suggestions */}
          {suggestions.length > 0 && (
              <div className="mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
                  <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-brand" />
                      {t('Suggested for you')}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {suggestions.map((person) => (
                          <Card key={person.email} className="overflow-hidden border-s-4 border-s-brand">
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
                                                  {t('{n} mutual friends including {name}', { n: person.mutual_count, name: person.mutual_friends_names[0] })}
                                              </div>
                                          )}
                                      </div>
                                  </div>
                                  <Button 
                                      size="sm" 
                                      variant="outline"
                                      className="text-brand border-red-100 hover:bg-red-50"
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
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['connectionsWithStatus'] }),
                queryClient.invalidateQueries({ queryKey: ['pendingCount'] }),
              ]);
            }}
          >
            {unreachableCount > 0 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
                <p className="text-amber-900">
                  {rich(tn(
                    unreachableCount,
                    '<0>Waldo can’t email {n} person on your list.</0> Earlier emails to this address bounced or were reported as spam. Fix the address or remove them.',
                    '<0>Waldo can’t email {n} people on your list.</0> Earlier emails to these addresses bounced or were reported as spam. Fix the address or remove them.',
                  ), [<span className="font-medium" />])}
                </p>
                <Button size="sm" variant="outline" className="shrink-0 bg-surface" onClick={() => setOnlyUnreachable((v) => !v)}>
                  {onlyUnreachable ? t('Show everyone') : tn(unreachableCount, 'Show them', 'Show these {n}')}
                </Button>
              </div>
            )}
            <ConnectionsList 
              connections={listed}
              isLoading={isLoading}
              currentUserLocation={null}
              onDelete={(id) => deleteConnectionMutation.mutate(id)}
              onEdit={handleEdit}
              onInvite={null}
              showStatus={true}
            />
          </PullToRefresh>

      {/* Add Connection Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('Add Connection')}</DialogTitle>
          </DialogHeader>
          {/* A real form with autocomplete names, so the browser can fill the
              fields from a contact (on iPhone: the contact suggestion above the keyboard). */}
          <form
            className="space-y-4 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              if ((newConnectionEmail || newConnectionPhone) && !addConnectionMutation.isPending) addConnectionMutation.mutate();
            }}
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">{t('First Name')}</Label>
                <Input
                  id="firstName"
                  name="given-name"
                  autoComplete="given-name"
                  placeholder={t('John')}
                  value={newConnectionFirstName}
                  onChange={(e) => setNewConnectionFirstName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">{t('Last Name')}</Label>
                <Input
                  id="lastName"
                  name="family-name"
                  autoComplete="family-name"
                  placeholder={t('Doe')}
                  value={newConnectionLastName}
                  onChange={(e) => setNewConnectionLastName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">{t('Contact Methods (provide at least one)')}</Label>
              <div className="space-y-3 bg-gray-50 p-3 rounded-lg border border-gray-100">
                <div>
                  <Label htmlFor="email" className="text-xs text-gray-500">{t('Email address')}</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="friend@example.com"
                    value={newConnectionEmail}
                    onChange={(e) => setNewConnectionEmail(e.target.value)}
                    className="mt-1 bg-surface"
                  />
                </div>
                <div>
                  <Label htmlFor="phone" className="text-xs text-gray-500">{t('Mobile Phone')}</Label>
                  <Input
                    id="phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+1 (555) 000-0000"
                    value={newConnectionPhone}
                    onChange={(e) => setNewConnectionPhone(e.target.value)}
                    className="mt-1 bg-surface"
                  />
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Switch
                id="sms-updates"
                checked={receivesSms}
                onCheckedChange={setReceivesSms}
              />
              <Label htmlFor="sms-updates">{t('Receive text message updates')}</Label>
            </div>



            <Button
              type="submit"
              disabled={(!newConnectionEmail && !newConnectionPhone) || addConnectionMutation.isPending}
              className="w-full bg-brand hover:bg-brand-dark"
            >
              {t('Add Contact')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Connection Dialog */}
      <Dialog open={!!editingConnection} onOpenChange={(open) => !open && setEditingConnection(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('Edit Connection')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-firstName">{t('First Name')}</Label>
                <Input
                  id="edit-firstName"
                  value={editForm.first_name}
                  onChange={(e) => setEditForm({...editForm, first_name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-lastName">{t('Last Name')}</Label>
                <Input
                  id="edit-lastName"
                  value={editForm.last_name}
                  onChange={(e) => setEditForm({...editForm, last_name: e.target.value})}
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit-email">{t('Email Address')}</Label>
              <Input
                id="edit-email"
                value={editForm.connected_user_email}
                onChange={(e) => setEditForm({...editForm, connected_user_email: e.target.value})}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-phone">{t('Mobile Phone')}</Label>
              <Input
                id="edit-phone"
                value={editForm.mobile_phone}
                onChange={(e) => setEditForm({...editForm, mobile_phone: e.target.value})}
              />
            </div>
            
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Switch
                id="edit-sms-updates"
                checked={editForm.receives_sms_updates}
                onCheckedChange={(checked) => setEditForm({...editForm, receives_sms_updates: checked})}
              />
              <Label htmlFor="edit-sms-updates">{t('Receive text message updates')}</Label>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setEditingConnection(null)}>{t('Cancel')}</Button>
              <Button
                onClick={() => updateConnectionMutation.mutate({ id: editingConnection.id, data: editForm })}
                disabled={updateConnectionMutation.isPending}
                className="bg-brand hover:bg-brand-dark"
              >
                {t('Save Changes')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Import Contacts Dialog */}
      <ContactImport
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        saved={savedContacts}
        onImported={(count) => {
          queryClient.invalidateQueries({ queryKey: ['savedContacts'] });
          if (count !== null) openPickerAfterImport(count);
        }}
        onChooseContacts={() => { setShowImportDialog(false); setJustImported(null); setShowPicker(true); }}
      />

      <ContactPicker
        open={showPicker}
        onOpenChange={setShowPicker}
        contacts={importedContacts}
        existingEmails={ownConnectionEmails}
        justImported={justImported}
        onAdd={(contacts) => bulkImportMutation.mutate(contacts)}
        isAdding={bulkImportMutation.isPending}
      />


    </div>
  );
}

// One option in the Add menu: an icon, what it does, and a short hint.
function AddMenuItem({ icon: Icon, title, hint, onSelect }) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="items-start gap-3 rounded-lg px-2.5 py-2 cursor-pointer">
      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-gray-500" />
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block text-xs text-gray-500">{hint}</span>
      </span>
    </DropdownMenuItem>
  );
}
