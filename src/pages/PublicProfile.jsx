import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { MapPin, Bell, CheckCircle, Loader2, AlertTriangle, User } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { format, parseISO, differenceInDays, isWithinInterval, isAfter, addDays, subDays } from 'date-fns';

export default function PublicProfile() {
    const { profileId } = useParams();

    const [events, setEvents] = useState([]);
    const [ownerName, setOwnerName] = useState('');
    const [ownerEmail, setOwnerEmail] = useState('');
    const [ownerAvatar, setOwnerAvatar] = useState('');
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    const [subscriberEmail, setSubscriberEmail] = useState('');
    const [subscribeStatus, setSubscribeStatus] = useState(null);
    const [subscribeMessage, setSubscribeMessage] = useState('');

    useEffect(() => {
        if (!profileId) { setNotFound(true); setLoading(false); return; }
        loadProfile();
    }, [profileId]);

    const loadProfile = async () => {
        try {
            const res = await base44.functions.invoke('getProfileByProfileId', { profile_id: profileId });
            const data = res.data;
            setEvents(data.events || []);
            setOwnerName(data.owner_name || '');
            setOwnerEmail(data.owner_email || '');
            setOwnerAvatar(data.owner_avatar || '');
            if (!data.owner_email) setNotFound(true);
        } catch (e) {
            setNotFound(true);
        } finally {
            setLoading(false);
        }
    };

    const handleSubscribe = async (e) => {
        e.preventDefault();
        if (!subscriberEmail.trim() || !ownerEmail) return;
        setSubscribeStatus('loading');
        try {
            const res = await base44.functions.invoke('subscribeToProfile', {
                profileOwnerEmail: ownerEmail,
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
        return e.start_date <= today && (!e.end_date || e.end_date >= today);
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
                    <Avatar className="w-20 h-20 mx-auto mb-3 border-4 border-white shadow-md">
                        <AvatarImage src={ownerAvatar} />
                        <AvatarFallback className="bg-[#E53935] text-white text-2xl">
                            {ownerName?.charAt(0).toUpperCase() || <User className="w-8 h-8" />}
                        </AvatarFallback>
                    </Avatar>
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
                    <div className="bg-white rounded-xl overflow-hidden border border-gray-100">
                        {/* Desktop Header */}
                        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-[#E53935] text-white text-sm font-medium">
                            <div className="col-span-2">Start</div>
                            <div className="col-span-2">Duration</div>
                            <div className="col-span-2">End</div>
                            <div className="col-span-3">City</div>
                            <div className="col-span-3">Country</div>
                        </div>
                        {/* Mobile Header */}
                        <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 bg-[#E53935] text-white text-sm font-medium">
                            <div className="col-span-5">Dates</div>
                            <div className="col-span-7">City</div>
                        </div>

                        <div className="divide-y divide-gray-50">
                            {events.map((event, index) => {
                                const today = new Date();
                                const startDate = parseISO(event.start_date);
                                const isCurrent = event.end_date
                                    ? isWithinInterval(today, { start: startDate, end: parseISO(event.end_date) })
                                    : isAfter(today, startDate) || format(today, 'yyyy-MM-dd') === event.start_date;

                                const calculateDuration = (start, end) => {
                                    if (!end) {
                                        const days = differenceInDays(today, parseISO(start)) + 1;
                                        return `${days} days`;
                                    }
                                    const nights = differenceInDays(parseISO(end), parseISO(start));
                                    if (nights <= 0) return '1 day';
                                    return nights === 1 ? '1 night' : `${nights} nights`;
                                };

                                const formatDate = (date) => {
                                    if (!date) return 'Open Ended';
                                    return format(parseISO(date), "dd MMM ''yy");
                                };

                                const nextEvent = events[index + 1];
                                let gapElement = null;
                                if (nextEvent && nextEvent.end_date) {
                                    const diff = differenceInDays(startDate, parseISO(nextEvent.end_date));
                                    if (diff > 1) {
                                        const gapStart = addDays(parseISO(nextEvent.end_date), 1);
                                        const gapEnd = subDays(startDate, 1);
                                        gapElement = (
                                            <div className="bg-yellow-50 border-y border-yellow-100 px-6 py-2 flex items-center justify-center gap-2 text-sm text-yellow-800">
                                                <AlertTriangle className="w-4 h-4 text-yellow-600" />
                                                <span>Missing location data between <strong>{format(gapStart, "d MMM")}</strong> and <strong>{format(gapEnd, "d MMM")}</strong></span>
                                            </div>
                                        );
                                    }
                                }

                                return (
                                    <React.Fragment key={event.id}>
                                        {/* Desktop Row */}
                                        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-gray-50 transition-colors">
                                            <div className="col-span-2 text-sm text-gray-700">{formatDate(event.start_date)}</div>
                                            <div className="col-span-2">
                                                <Badge variant="outline" className={isCurrent ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-50 text-gray-600 border-gray-200"}>
                                                    {calculateDuration(event.start_date, event.end_date)}
                                                </Badge>
                                            </div>
                                            <div className="col-span-2 text-sm text-gray-700">{formatDate(event.end_date)}</div>
                                            <div className="col-span-3 text-sm text-gray-900 font-medium">
                                                {event.city}{event.state_code ? `, ${event.state_code}` : (event.state ? `, ${event.state}` : '')}
                                            </div>
                                            <div className="col-span-3 text-sm text-gray-700">{event.country}</div>
                                        </div>

                                        {/* Mobile Row */}
                                        <div className="md:hidden grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-gray-50 transition-colors">
                                            <div className="col-span-5 flex items-stretch gap-2">
                                                <div className={`w-0.5 rounded-full ${isCurrent ? 'bg-green-500' : 'bg-transparent'}`} />
                                                <div className="flex flex-col text-sm text-gray-700">
                                                    <span>{formatDate(event.end_date)}</span>
                                                    <span>{formatDate(event.start_date)}</span>
                                                </div>
                                            </div>
                                            <div className="col-span-7 text-sm text-gray-900 font-medium">
                                                {event.city}{event.state_code ? `, ${event.state_code}` : (event.state ? `, ${event.state}` : '')}
                                            </div>
                                        </div>

                                        {gapElement}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}