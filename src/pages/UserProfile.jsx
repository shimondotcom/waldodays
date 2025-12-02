import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '../utils';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Calendar, UserPlus, Shield, Users } from 'lucide-react';
import { toast } from "sonner";
import CityCard from '@/components/places/CityCard';

export default function UserProfile() {
    const urlParams = new URLSearchParams(window.location.search);
    const targetUserId = urlParams.get('userId'); // This is the email actually, based on feed links
    const [currentUser, setCurrentUser] = useState(null);

    const queryClient = useQueryClient();

    useEffect(() => {
        base44.auth.me().then(setCurrentUser);
    }, []);

    // Fetch target user details - we need to find them in the users list or rely on what we have?
    // We don't have a "get user by email" public API for security usually.
    // But we can search connections to see if we are connected.
    // OR we can use a backend function to "getPublicProfile".

    const { data: profileData, isLoading, error } = useQuery({
        queryKey: ['publicProfile', targetUserId],
        queryFn: async () => {
            if (!targetUserId) return null;
            // We'll use a backend function to respect privacy boundaries
            const res = await base44.functions.invoke('getPublicProfile', { email: targetUserId });
            return res.data;
        },
        enabled: !!targetUserId
    });

    const sendInviteMutation = useMutation({
        mutationFn: async () => {
             return base44.functions.invoke('inviteUser', {
                email: targetUserId,
                // We might not have names here, rely on inviteUser logic or just send email
                visibility: 'connections'
             });
        },
        onSuccess: () => {
            toast.success("Invitation sent!");
            queryClient.invalidateQueries(['publicProfile']);
        },
        onError: (err) => toast.error("Failed to invite: " + err.message)
    });

    if (isLoading) return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div></div>;
    if (error || !profileData) return <div className="p-12 text-center">User not found or private.</div>;

    const { user: targetUser, isConnected, mutualConnections, publicPlaces, stats } = profileData;

    if (currentUser?.email === targetUserId) {
        window.location.href = createPageUrl('Profile');
        return null;
    }

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-8">
            {/* Header */}
            <Card>
                <CardContent className="pt-6">
                    <div className="flex flex-col md:flex-row items-center gap-6 text-center md:text-left">
                        <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
                            <AvatarImage src={targetUser.avatar} />
                            <AvatarFallback className="bg-gray-200 text-xl">
                                {targetUser.name?.charAt(0)}
                            </AvatarFallback>
                        </Avatar>
                        
                        <div className="flex-1">
                            <h1 className="text-2xl font-bold text-gray-900">{targetUser.name}</h1>
                            
                            {isConnected ? (
                                <div className="text-green-600 font-medium flex items-center justify-center md:justify-start gap-1 mt-1">
                                    <Shield className="w-4 h-4" /> Connected
                                </div>
                            ) : (
                                <div className="text-gray-500 text-sm mt-1">
                                    {mutualConnections > 0 ? `${mutualConnections} mutual connections` : 'No mutual connections'}
                                </div>
                            )}
                        </div>

                        {!isConnected && (
                            <Button 
                                onClick={() => sendInviteMutation.mutate()} 
                                className="bg-[#E53935] hover:bg-[#D32F2F]"
                            >
                                <UserPlus className="w-4 h-4 mr-2" />
                                Connect
                            </Button>
                        )}
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-4 mt-8 border-t pt-6">
                        <div className="text-center">
                            <div className="text-2xl font-bold text-gray-900">{stats.places}</div>
                            <div className="text-xs text-gray-500 uppercase tracking-wider">Places</div>
                        </div>
                        <div className="text-center border-l border-gray-100">
                            <div className="text-2xl font-bold text-gray-900">{stats.countries}</div>
                            <div className="text-xs text-gray-500 uppercase tracking-wider">Countries</div>
                        </div>
                        <div className="text-center border-l border-gray-100">
                            <div className="text-2xl font-bold text-gray-900">{stats.connections}</div>
                            <div className="text-xs text-gray-500 uppercase tracking-wider">Friends</div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Content - Dependent on Privacy */}
            {isConnected || publicPlaces.length > 0 ? (
                <div className="space-y-6">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-[#E53935]" />
                        {isConnected ? "Places" : "Public Places"}
                    </h2>
                    
                    {publicPlaces.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {publicPlaces.map(place => (
                                <div key={place.id} className="bg-white border rounded-xl overflow-hidden shadow-sm p-4">
                                    <h3 className="font-bold text-gray-900">{place.name}</h3>
                                    <p className="text-sm text-gray-500">{place.city}, {place.country}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 italic">No places to show.</p>
                    )}
                </div>
            ) : (
                <div className="bg-gray-50 rounded-xl p-8 text-center">
                    <Lock className="w-8 h-8 text-gray-400 mx-auto mb-3" />
                    <h3 className="font-medium text-gray-900">Private Profile</h3>
                    <p className="text-gray-500 text-sm mt-1">Connect with {targetUser.name} to see their full profile and places.</p>
                </div>
            )}
        </div>
    );
}