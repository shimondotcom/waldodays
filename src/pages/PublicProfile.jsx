import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { waldo } from '@/api/waldoClient';
import { MapPin, Bell, CheckCircle, Loader2, User } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Logo from '@/components/Logo';
import TravelSection from '@/components/travel/TravelSection';

// A person's public page, where their email signature links. Trips are
// private, so it shows only where they are now (or were last) and lets
// someone ask for arrival emails. If they turned it on, it also shows the
// countries and US states they've been to, without dates.
export default function PublicProfile() {
    const { profileId } = useParams();

    const [current, setCurrent] = useState(null);
    const [travel, setTravel] = useState(null);
    const [ownerName, setOwnerName] = useState('');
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
            const res = await waldo.functions.invoke('getProfileByProfileId', { profile_id: profileId });
            const data = res.data;
            setCurrent(data.current || null);
            setTravel(data.travel || null);
            setOwnerName(data.owner_name || '');
            setOwnerAvatar(data.owner_avatar || '');
            if (!data.owner_name) setNotFound(true);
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
            const res = await waldo.functions.invoke('subscribeToProfile', {
                profile_id: profileId,
                subscriberEmail: subscriberEmail.trim()
            });
            if (res.data?.success) {
                setSubscribeStatus('success');
                setSubscribeMessage("Almost done! Check your inbox and click the link to confirm.");
            } else {
                throw new Error(res.data?.error || 'Subscription failed');
            }
        } catch (err) {
            setSubscribeStatus('error');
            setSubscribeMessage(err.message || 'Something went wrong. Please try again.');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-paper flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
        );
    }

    if (notFound) {
        return (
            <div className="min-h-screen bg-paper flex flex-col items-center justify-center text-center px-6">
                <MapPin className="w-10 h-10 text-gray-300 mb-4" />
                <h2 className="text-xl font-semibold text-gray-700">Profile not found</h2>
                <p className="text-gray-400 mt-2">This profile doesn't exist.</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-paper">
            {/* Header */}
            <header className="border-b border-gray-200 px-4 sm:px-6">
                <div className="max-w-4xl mx-auto h-16 flex items-center justify-between">
                    <a href="/" aria-label="Waldo home"><Logo className="h-8" /></a>
                    <a href="/login?mode=signup" className="text-sm font-medium bg-ink text-paper hover:bg-ink/85 px-4 py-2 rounded-full transition-colors">
                        Start your own
                    </a>
                </div>
            </header>

            <div className="max-w-4xl mx-auto px-4 py-10">
                {/* Profile Header */}
                <div className="mb-8 text-center">
                    <Avatar className="w-20 h-20 mx-auto mb-3 border-4 border-surface shadow-md">
                        <AvatarImage src={ownerAvatar} />
                        <AvatarFallback className="bg-brand text-white text-2xl">
                            {ownerName?.charAt(0).toUpperCase() || <User className="w-8 h-8" />}
                        </AvatarFallback>
                    </Avatar>
                    <h1 className="font-display text-4xl leading-tight text-ink">{ownerName}</h1>
                    {(current?.city || current?.country) && (
                        <div className="flex items-center justify-center gap-1.5 mt-2 text-brand">
                            <MapPin className="w-4 h-4" />
                            <span className="text-sm font-medium">
                                {current.is_current ? 'Currently in' : 'Last seen in'} {[current.city, current.country].filter(Boolean).join(', ')}
                            </span>
                        </div>
                    )}
                </div>

                {/* Subscribe Card */}
                <div className="max-w-2xl mx-auto bg-surface rounded-2xl border border-gray-200 shadow-sm p-6">
                    <div className="flex items-center gap-2 mb-1">
                        <Bell className="w-4 h-4 text-brand" />
                        <h2 className="font-semibold text-gray-900 text-sm">Get {ownerName.split(' ')[0] || 'their'}{ownerName.split(' ')[0] ? '\u2019s' : ''} updates</h2>
                    </div>
                    <p className="text-sm text-gray-400 mb-4">An email when {ownerName.split(' ')[0] || 'they'} arrives somewhere new. Unsubscribe anytime.</p>

                    {subscribeStatus === 'success' ? (
                        <div className="flex items-center gap-2 text-green-600 text-sm">
                            <CheckCircle className="w-4 h-4" />
                            <span>{subscribeMessage}</span>
                        </div>
                    ) : (
                        <form onSubmit={handleSubscribe} className="flex gap-2">
                            <Input
                                type="email"
                                name="email"
                                autoComplete="email"
                                placeholder="your@email.com"
                                value={subscriberEmail}
                                onChange={e => setSubscriberEmail(e.target.value)}
                                className="flex-1"
                                required
                            />
                            <Button
                                type="submit"
                                disabled={subscribeStatus === 'loading'}
                                className="bg-brand hover:bg-brand-dark text-white"
                            >
                                {subscribeStatus === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Subscribe'}
                            </Button>
                        </form>
                    )}
                    {subscribeStatus === 'error' && (
                        <p className="text-red-500 text-xs mt-2">{subscribeMessage}</p>
                    )}
                </div>

                <div className="mt-10">
                    <TravelSection profileId={profileId} travel={travel} />
                </div>
            </div>
        </div>
    );
}
