import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import ConnectionsList from '../components/connections/ConnectionsList';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';

export default function PendingInvites() {
  const queryClient = useQueryClient();
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  // Fetch only pending invites (outgoing connections that are not invited)
  const { data: pendingConnections = [], isLoading } = useQuery({
    queryKey: ['pendingConnections'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.Connection.filter({ user_id: u.id, invited: false });
    },
    enabled: !!user,
  });

  const inviteConnectionMutation = useMutation({
    mutationFn: async (connection) => {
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
      queryClient.invalidateQueries({ queryKey: ['pendingConnections'] });
      if (data.emailSent) {
        toast.success("Invitation sent successfully");
      } else {
        toast.warning("Marked as invited, but email failed");
      }
    },
    onError: (error) => {
      toast.error("Failed to send invitation: " + error.message);
    }
  });

  const inviteAllMutation = useMutation({
    mutationFn: async (connectionsToInvite) => {
      let sentCount = 0;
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
      queryClient.invalidateQueries({ queryKey: ['pendingConnections'] });
      toast.success(`Sent ${count} invitations`);
    }
  });

  const deleteConnectionMutation = useMutation({
    mutationFn: async (id) => {
      return base44.entities.Connection.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pendingConnections'] });
      toast.success("Removed from pending list");
    },
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link to={createPageUrl('Connections')}>
            <Button variant="ghost" size="icon">
                <ArrowLeft className="w-5 h-5" />
            </Button>
        </Link>
        <h1 className="text-2xl font-bold">Pending Invites</h1>
      </div>

      <div className="flex justify-end mb-4">
        {pendingConnections.length > 0 && (
            <Button
            onClick={() => inviteAllMutation.mutate(pendingConnections)}
            disabled={inviteAllMutation.isPending}
            className="gap-2 bg-[#E53935] hover:bg-[#D32F2F]"
            >
            {inviteAllMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
                <Mail className="w-4 h-4" />
            )}
            Invite All ({pendingConnections.length})
            </Button>
        )}
      </div>

      <ConnectionsList 
        connections={pendingConnections}
        isLoading={isLoading}
        currentUserLocation={null}
        onDelete={(id) => deleteConnectionMutation.mutate(id)}
        onInvite={(c) => inviteConnectionMutation.mutate(c)}
        showStatus={false} // Don't show arrows on pending page
      />
    </div>
  );
}