import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { Mail, MapPin, Clock, Users, ArrowRight } from 'lucide-react';

export default function Activity() {
  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: activities, isLoading } = useQuery({
    queryKey: ['activities', user?.id],
    queryFn: async () => {
      const res = await base44.entities.Activity.filter({ user_id: user.id }, '-created_date', 50);
      return res;
    },
    enabled: !!user,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const getActivityIcon = (type) => {
    switch (type) {
      case 'location_requested':
        return <Mail className="w-5 h-5 text-blue-500" />;
      case 'location_shared':
        return <MapPin className="w-5 h-5 text-green-500" />;
      case 'email_opened':
        return <Mail className="w-5 h-5 text-purple-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getActivityMessage = (activity) => {
    const friendName = activity.friend_name || activity.friend_email || 'Someone';
    const timeAgo = getTimeAgo(new Date(activity.created_date));

    switch (activity.type) {
      case 'location_requested':
        return (
          <>
            <span className="font-medium text-gray-900">Location requested</span>
            <span className="text-gray-600"> from </span>
            <span className="font-medium text-gray-900">{friendName}</span>
          </>
        );
      case 'location_shared':
        return (
          <>
            <span className="font-medium text-gray-900">{friendName}</span>
            <span className="text-gray-600"> shared their location in </span>
            <span className="font-medium text-gray-900">
              {activity.location_city}{activity.location_state ? `, ${activity.location_state}` : ''}
              {activity.location_country ? `, ${activity.location_country}` : ''}
            </span>
          </>
        );
      default:
        return <span className="text-gray-600">Activity occurred</span>;
    }
  };

  const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between pt-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Activity</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Track location requests and responses
          </p>
        </div>
        <Link to={createPageUrl('Connections')}>
          <button className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
            <Users className="w-4 h-4" />
            Connections
          </button>
        </Link>
      </div>

      {/* Activity Feed */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-4 animate-pulse">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 bg-gray-100 rounded w-3/4" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : activities && activities.length > 0 ? (
        <div className="space-y-3">
          {activities.map((activity) => (
            <div
              key={activity.id}
              className="bg-white rounded-xl border border-gray-100 p-4 flex items-start gap-4 hover:shadow-sm transition-shadow"
            >
              <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center flex-shrink-0 border border-gray-100">
                {getActivityIcon(activity.type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700">
                  {getActivityMessage(activity)}
                </p>
                <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {getTimeAgo(new Date(activity.created_date))}
                </p>
              </div>
              {activity.type === 'location_shared' && activity.location_city && (
                <Link to={createPageUrl('FriendsMap')}>
                  <button className="flex items-center gap-1 text-xs text-[#E53935] hover:text-[#D32F2F] whitespace-nowrap">
                    View on map
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </Link>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center">
          <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-gray-700 mb-1">No activity yet</p>
          <p className="text-xs text-gray-400 mb-4">
            Request locations from your connections to see activity here
          </p>
          <Link to={createPageUrl('Connections')}>
            <button className="bg-[#E53935] hover:bg-[#D32F2F] text-white text-sm font-medium px-4 py-2 rounded-lg">
              Go to Connections
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}