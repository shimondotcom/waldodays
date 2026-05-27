import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { MapPin, Calendar, Bell, CheckCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format, parseISO } from 'date-fns';

export default function PublicProfile() {
    const { userEmail } = useParams();
    const email = userEmail ? decodeURIComponent(userEmail) : null;

    const [events, setEvents] = useState([]);
    const [ownerName, setOwnerName] = useState('');
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    const [subscriberEmail, setSubscriberEmail] = useState('');
    const [subscribeStatus, setSubscribeStatus] = useState(null); // null | 'loading' | 'success' | 'error'
    const [subscribeMessage, setSubscribeMessage] = useState('');

    useEffect(() => {
        if (!email) { setNotFound(true); setLoading(false); return; }
        loadProfile();
    }, [email]);

    const loadProfile = async () => {
        try {
            const res = await base44.functions.invoke('getPublicTimeline', { email });
            const evts = res.data?.events || [];
            setEvents(evts);

            // Try to get owner name from profile
            const profileRes = await base44.functions.invoke('getPublicProfile', { target_email: email }).catch(() => null);
            const name = profileRes?.data?.profile?.full_name || profileRes?.data?.profile?.connected_user_name || email;
            setOwnerName(name);

            if (evts.length === 0 && !name) setNotFound(true);
        } catch (e) {
            setNotFound(true);
        } finally {
            setLoading(false);
        }
    };

    const handleSubscribe = async (e) => {
        e.preventDefault();
        if (!subscriberEmail.trim()) return;
        setSubscribeStatus('loading');
        try {
            const res = await base44.functions.invoke('subscribeToProfile', {
                profileOwnerEmail: email,
                subscriberEmail: subscriberEmail.trim()
            });
            if (res.data?.success) {
                setSubscribeStatus('success');
                setSubscribeMessage(res.data.alreadySubscribed
                    ? "You're already subscribed!"
                    : "You're subscribed! You'll get an email when they travel somewhere new.");
            } else {
                throw new Error(res.data?.error || 'Subscription failed');
            }
        } catch (err) {
            setSubscribeStatus('error');
            setSubscribeMessage(err.message || 'Something went wrong. Please try again.');
        }
    };

    const currentLocation = events.find(e => {
        const today = new Date().toISOString().split('T')[0];
        return e.start_date <= today && e.end_date >= today;
    });

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
        );
    }

    if (notFound) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center text-center px-6">
                <MapPin className="w-10 h-10 text-gray-300 mb-4" />
                <h2 className="text-xl font-semibold text-gray-700">Profile not found</h2>
                <p className="text-gray-400 mt-2">This traveler's profile doesn't exist or has no public trips yet.</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
                <img
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png"
                    alt="Waldo"
                    className="h-9"
                />
            </div>

            <div className="max-w-2xl mx-auto px-4 py-10">
                {/* Profile Header */}
                <div className="mb-8 text-center">
                    <h1 className="text-2xl font-bold text-gray-900">{ownerName}</h1>
                    {currentLocation && (
                        <div className="flex items-center justify-center gap-1.5 mt-2 text-[#E53935]">
                            <MapPin className="w-4 h-4" />
                            <span className="text-sm font-medium">
                                Currently in {currentLocation.city}{currentLocation.country ? `, ${currentLocation.country}` : ''}
                            </span>
                        </div>
                    )}
                </div>

                {/* Subscribe Card */}
                <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8">
                    <div className="flex items-center gap-2 mb-1">
                        <Bell className="w-4 h-4 text-[#E53935]" />
                        <h2 className="font-semibold text-gray-900 text-sm">Get location updates</h2>
                    </div>
                    <p className="text-sm text-gray-400 mb-4">Subscribe to receive an email whenever {ownerName.split(' ')[0] || 'they'} travels somewhere new.</p>

                    {subscribeStatus === 'success' ? (
                        <div className="flex items-center gap-2 text-green-600 text-sm">
                            <CheckCircle className="w-4 h-4" />
                            <span>{subscribeMessage}</span>
                        </div>
                    ) : (
                        <form onSubmit={handleSubscribe} className="flex gap-2">
                            <Input
                                type="email"
                                placeholder="your@email.com"
                                value={subscriberEmail}
                                onChange={e => setSubscriberEmail(e.target.value)}
                                className="flex-1"
                                required
                            />
                            <Button
                                type="submit"
                                disabled={subscribeStatus === 'loading'}
                                className="bg-[#E53935] hover:bg-[#D32F2F] text-white"
                            >
                                {subscribeStatus === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Subscribe'}
                            </Button>
                        </form>
                    )}
                    {subscribeStatus === 'error' && (
                        <p className="text-red-500 text-xs mt-2">{subscribeMessage}</p>
                    )}
                </div>

                {/* Travel Timeline */}
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Travel Timeline</h2>
                {events.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                        <MapPin className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="text-sm">No public trips yet.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {events.map(event => (
                            <div key={event.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-start gap-4">
                                {event.image_url || (event.images && event.images[0]) ? (
                                    <img
                                        src={event.image_url || event.images[0]}
                                        alt={event.city}
                                        className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
                                    />
                                ) : (
                                    <div className="w-14 h-14 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
                                        <MapPin className="w-6 h-6 text-[#E53935]" />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-gray-900 text-sm">
                                        {event.city}{event.country ? `, ${event.country}` : ''}
                                    </h3>
                                    <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-400">
                                        <Calendar className="w-3 h-3" />
                                        <span>
                                            {format(parseISO(event.start_date), 'MMM d, yyyy')}
                                            {event.end_date && event.end_date !== event.start_date && (
                                                <> — {format(parseISO(event.end_date), 'MMM d, yyyy')}</>
                                            )}
                                        </span>
                                    </div>
                                    {event.description && (
                                        <p className="text-sm text-gray-500 mt-1 line-clamp-2">{event.description}</p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}