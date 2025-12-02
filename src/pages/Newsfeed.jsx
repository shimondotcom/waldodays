import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import FeedCard from '../components/newsfeed/FeedCard';
import { Button } from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export default function Newsfeed() {
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (frequency) => base44.auth.updateMe({ notification_frequency: frequency }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      toast.success("Notification settings saved");
      setIsSettingsOpen(false);
    },
    onError: () => toast.error("Failed to update settings")
  });

  const generateDataMutation = useMutation({
    mutationFn: () => base44.functions.invoke('generateTestData'),
    onSuccess: (res) => {
        if (res.data.success) {
            queryClient.invalidateQueries({ queryKey: ['connections'] });
            queryClient.invalidateQueries({ queryKey: ['feedLocations'] });
            toast.success(`Created ${res.data.connections} connections and ${res.data.events} events!`);
        } else {
            toast.error("Failed to generate data");
        }
    },
    onError: (err) => toast.error("Error: " + err.message)
  });

  const hideMutation = useMutation({
    mutationFn: (id) => base44.entities.LocationEvent.update(id, { visibility: 'private' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feedLocations'] });
      toast.success("Update removed from newsfeed");
    },
    onError: () => toast.error("Failed to remove update")
  });

  const { data: connections = [] } = useQuery({
    queryKey: ['connections'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.Connection.filter({ user_id: u.id, status: 'accepted' });
    },
    enabled: !!user,
  });

  const { data: allLocations = [] } = useQuery({
    queryKey: ['feedLocations'],
    queryFn: () => base44.entities.LocationEvent.list('-updated_date', 50),
  });

  // Filter locations from connections and self (no public feed)
  const feedLocations = React.useMemo(() => {
    if (!user) return [];
    const allowedEmails = [
      user.email, 
      ...connections.map(c => c.connected_user_email)
    ];
    return allLocations.filter(loc => {
      // Exclude private/hidden events
      if (loc.visibility === 'private') return false;
      return allowedEmails.includes(loc.created_by);
    });
  }, [allLocations, connections, user]);

  // Create user lookup
  const usersMap = React.useMemo(() => {
    const map = {};
    
    // Add current user
    if (user) {
      map[user.email] = {
        email: user.email,
        name: user.display_name || user.full_name || user.email.split('@')[0],
        avatar: user.avatar,
      };
    }

    // Add connections
    connections.forEach(conn => {
      map[conn.connected_user_email] = {
        email: conn.connected_user_email,
        name: conn.connected_user_name || conn.connected_user_email.split('@')[0],
        avatar: conn.connected_user_avatar,
      };
    });

    // Fallback for any missing users found in locations (shouldn't happen with filter but good for safety)
    allLocations.forEach(loc => {
      if (!map[loc.created_by]) {
        map[loc.created_by] = {
          email: loc.created_by,
          name: loc.created_by.split('@')[0].split('.').map(n => 
            n.charAt(0).toUpperCase() + n.slice(1)
          ).join(' '),
        };
      }
    });
    return map;
  }, [allLocations, connections, user]);

  return (
    <div className="max-w-2xl mx-auto mt-6">

      {/* Notification Settings */}
      <div className="flex justify-center mb-6">
        <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
          <DialogTrigger asChild>
            <Button 
              variant="link" 
              className="text-[#E53935] hover:text-[#D32F2F] flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Notification Settings
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Notification Preferences</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
                  <h4 className="text-sm font-medium mb-2">Developer Tools</h4>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => generateDataMutation.mutate()}
                    disabled={generateDataMutation.isPending}
                    className="w-full"
                  >
                    {generateDataMutation.isPending ? "Generating..." : "Generate Test Data"}
                  </Button>
              </div>
              <RadioGroup 
                defaultValue={user?.notification_frequency || "instant"}
                onValueChange={(val) => updateSettingsMutation.mutate(val)}
                className="flex flex-col space-y-4"
              >
                <div className="flex items-center space-x-3 space-y-0">
                  <RadioGroupItem value="instant" id="instant" />
                  <div className="flex flex-col">
                    <Label htmlFor="instant" className="font-medium">Instant Updates</Label>
                    <span className="text-sm text-gray-500">Receive notifications immediately when friends move</span>
                  </div>
                </div>
                <div className="flex items-center space-x-3 space-y-0">
                  <RadioGroupItem value="daily" id="daily" />
                  <div className="flex flex-col">
                    <Label htmlFor="daily" className="font-medium">Daily Summary</Label>
                    <span className="text-sm text-gray-500">Get a single email every day with updates</span>
                  </div>
                </div>
                <div className="flex items-center space-x-3 space-y-0">
                  <RadioGroupItem value="weekly" id="weekly" />
                  <div className="flex flex-col">
                    <Label htmlFor="weekly" className="font-medium">Weekly Digest</Label>
                    <span className="text-sm text-gray-500">Get a summary every Sunday at 10am UTC</span>
                  </div>
                </div>
              </RadioGroup>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Feed */}
      {feedLocations.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No activity yet. Add connections to see their updates!
        </div>
      ) : (
        <div className="space-y-4">
          {feedLocations.map((event) => (
            <FeedCard
              key={event.id}
              event={event}
              user={usersMap[event.created_by]}
              currentUser={user}
              onDismiss={user?.email === event.created_by ? () => hideMutation.mutate(event.id) : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}