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

  // Fetch Friends' Places
  const { data: allPlaces = [] } = useQuery({
    queryKey: ['feedPlaces'],
    queryFn: () => base44.entities.Place.list('-created_date', 50),
  });

  // Fetch Friends' Connections (to see when they add someone)
  const { data: allConnections = [] } = useQuery({
    queryKey: ['feedConnections'],
    queryFn: () => base44.entities.Connection.list('-created_date', 100),
  });

  const { data: allLocations = [] } = useQuery({
    queryKey: ['feedLocations'],
    queryFn: () => base44.entities.LocationEvent.list('-updated_date', 50),
  });

  // Aggregate Feed Items
  const feedItems = React.useMemo(() => {
    if (!user) return [];
    
    const friendEmails = connections.map(c => c.connected_user_email);
    const allowedEmails = [user.email, ...friendEmails];

    const items = [];

    // 1. Locations
    allLocations.forEach(loc => {
      if (loc.visibility === 'private') return;
      if (allowedEmails.includes(loc.created_by)) {
        items.push({
          type: 'location',
          date: loc.updated_date || loc.created_date,
          data: loc,
          user_email: loc.created_by
        });
      }
    });

    // 2. Places
    allPlaces.forEach(place => {
      if (place.visibility === 'private') return;
      if (allowedEmails.includes(place.created_by)) {
        items.push({
          type: 'place',
          date: place.created_date,
          data: place,
          user_email: place.created_by
        });
      }
    });

    // 3. Connections (Grouped)
    // Filter connections created by my friends (excluding my own for now to reduce noise, or include? User said "in my newsfeed", usually implies friends' activity)
    // Assuming we want to see "Friend X connected with Y"
    const friendConnections = allConnections.filter(c => friendEmails.includes(c.user_id)); // Only friends' actions
    
    // Group by User + Date (within 1 hour window)
    const groups = {};
    friendConnections.forEach(conn => {
      if (conn.visibility === 'private') return;

      const date = new Date(conn.created_date);
      // Round to hour
      const key = `${conn.user_id}_${date.getFullYear()}${date.getMonth()}${date.getDate()}${date.getHours()}`;
      if (!groups[key]) {
        groups[key] = {
          user_id: conn.user_id,
          date: conn.created_date, // use most recent
          connections: []
        };
      }
      groups[key].connections.push(conn);
      // keep most recent date
      if (new Date(conn.created_date) > new Date(groups[key].date)) {
        groups[key].date = conn.created_date;
      }
    });

    Object.values(groups).forEach(group => {
      items.push({
        type: 'connection_group',
        date: group.date,
        data: group,
        user_email: group.user_id
      });
    });

    // Mock Data for Visual Verification (Multiple Connections)
    items.push({
      type: 'connection_group',
      date: new Date().toISOString(),
      user_email: 'alice.traveler@example.com',
      data: {
        user_id: 'alice.traveler@example.com',
        date: new Date().toISOString(),
        connections: [
          {
            id: 'mc1',
            connected_user_name: 'Sarah Connor',
            connected_user_avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces'
          },
          {
            id: 'mc2',
            connected_user_name: 'John Wick',
            connected_user_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=faces'
          },
          {
            id: 'mc3',
            connected_user_name: 'Ellen Ripley',
            connected_user_avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&h=150&fit=crop&crop=faces'
          },
          {
            id: 'mc4',
            connected_user_name: 'James Bond',
            connected_user_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces'
          }
        ]
      }
    });

    return items.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [allLocations, allPlaces, allConnections, connections, user]);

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

    // Mock Users for Demo
    map['alice.traveler@example.com'] = {
        name: 'Alice Traveler',
        email: 'alice.traveler@example.com',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=faces'
    };

    // Fallback for any missing users found in feed items
    feedItems.forEach(item => {
      const email = item.user_email;
      if (email && !map[email]) {
        map[email] = {
          email: email,
          name: email.split('@')[0].split('.').map(n => 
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
      {feedItems.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No activity yet. Add connections to see their updates!
        </div>
      ) : (
        <div className="space-y-4">
          {feedItems.map((item) => (
            <FeedCard
              key={`${item.type}-${item.data.id || item.date}`}
              type={item.type}
              data={item.data}
              user={usersMap[item.user_email]}
              currentUser={user}
              onDismiss={item.type === 'location' && user?.email === item.user_email ? () => hideMutation.mutate(item.data.id) : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}