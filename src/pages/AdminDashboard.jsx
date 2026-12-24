import React, { useState, useEffect, useMemo } from 'react';
import { waldo } from '@/api/waldoClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import { Shield, Mail, Users, MapPin, Calendar, TrendingUp, Globe, Activity } from 'lucide-react';
import EmailTemplateViewer from '../components/admin/EmailTemplateViewer';
import BuiltInEmailPreview, { BUILT_IN_EMAILS } from '../components/admin/BuiltInEmailPreview';
import PausedSenders from '../components/admin/PausedSenders';
import GrowthPanel from '../components/admin/GrowthPanel';
import { toast } from "sonner";
import { TABLE_PAGE_WIDTH } from '@/lib/pageWidth';

export default function AdminDashboard() {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [selectedBuiltIn, setSelectedBuiltIn] = useState(BUILT_IN_EMAILS[0]);
  const [selectedPanel, setSelectedPanel] = useState('growth');
  const queryClient = useQueryClient();

  const { data: currentUser, isLoading: isUserLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => waldo.auth.me(),
    retry: false,
  });

  useEffect(() => {
    if (!isUserLoading && (!currentUser || currentUser.role !== 'admin')) {
      window.location.href = createPageUrl('Home');
    }
  }, [currentUser, isUserLoading]);

  // Fetch all data for analytics
  const { data: allLocations = [] } = useQuery({
    queryKey: ['allLocations'],
    queryFn: () => waldo.entities.LocationEvent.list('-created_date', 10000),
    enabled: currentUser?.role === 'admin',
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['allUsers'],
    queryFn: () => waldo.entities.User.list(),
    enabled: currentUser?.role === 'admin',
  });

  const { data: allConnections = [] } = useQuery({
    queryKey: ['allConnections'],
    queryFn: () => waldo.entities.Connection.list('-created_date', 10000),
    enabled: currentUser?.role === 'admin',
  });

  const { data: templates = [], isLoading: isTemplatesLoading } = useQuery({
    queryKey: ['emailTemplates'],
    queryFn: () => waldo.entities.EmailTemplate.list('name', 100),
    enabled: currentUser?.role === 'admin',
    select: (data) => data.filter(t => ['location_update_email', 'location_expiry_reminder', 'next_location_reminder', 'invite_email', 'home_base_request', 'where_are_you_request', 'location_request', 'friend_location_request'].includes(t.name)),
  });

  // Calculate analytics
  const analytics = React.useMemo(() => {
    const today = new Date();
    const last7Days = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Unique countries
    const countries = new Set(allLocations.map(loc => loc.country));
    
    // Unique cities
    const cities = new Set(allLocations.map(loc => `${loc.city}, ${loc.country}`));

    // Trips added (each location event is a trip)
    const tripsLast7Days = allLocations.filter(loc => 
      new Date(loc.created_date) > last7Days
    ).length;

    const tripsLast30Days = allLocations.filter(loc => 
      new Date(loc.created_date) > last30Days
    ).length;

    // Active users (users who added locations in last 30 days)
    const activeUserIds = new Set(allLocations
      .filter(loc => new Date(loc.created_date) > last30Days)
      .map(loc => loc.created_by)
    );

    // Top countries by trips
    const countryCounts = {};
    allLocations.forEach(loc => {
      countryCounts[loc.country] = (countryCounts[loc.country] || 0) + 1;
    });
    const topCountries = Object.entries(countryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    // Average trips per user
    const tripsByUser = {};
    allLocations.forEach(loc => {
      tripsByUser[loc.created_by] = (tripsByUser[loc.created_by] || 0) + 1;
    });
    const avgTripsPerUser = allUsers.length > 0 
      ? (allLocations.length / allUsers.length).toFixed(1)
      : 0;

    // Subscriber connections (unique email subscribers)
    const totalSubscribers = allConnections.length;
    const subscribersLast7Days = allConnections.filter(conn => 
      new Date(conn.created_date) > last7Days
    ).length;
    const subscribersLast30Days = allConnections.filter(conn => 
      new Date(conn.created_date) > last30Days
    ).length;

    // Unique subscribers per user (to show growth vs user count)
    const subscribersByUser = {};
    allConnections.forEach(conn => {
      subscribersByUser[conn.user_id] = (subscribersByUser[conn.user_id] || 0) + 1;
    });
    const avgSubscribersPerUser = allUsers.length > 0 
      ? (totalSubscribers / allUsers.length).toFixed(1)
      : 0;

    return {
      totalUsers: allUsers.length,
      activeUsers: activeUserIds.size,
      totalSubscribers,
      subscribersLast7Days,
      subscribersLast30Days,
      avgSubscribersPerUser,
      totalTrips: allLocations.length,
      uniqueCountries: countries.size,
      uniqueCities: cities.size,
      tripsLast7Days,
      tripsLast30Days,
      topCountries,
      avgTripsPerUser,
    };
  }, [allLocations, allUsers, allConnections]);

  const updateTemplateMutation = useMutation({
    mutationFn: (data) => waldo.entities.EmailTemplate.update(data.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
      toast.success("Template saved");
    },
    onError: (error) => toast.error(`Failed to save: ${error.message}`),
  });

  if (isUserLoading || !currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-gray-800 rounded-full animate-spin" />
      </div>
    );
  }

  const templateLabels = {
    location_update_email: 'Location Update',
    location_expiry_reminder: 'Last Day of a Stay',
    next_location_reminder: 'End of Trip Reminder',
    invite_email: 'Invite Email',
    home_base_request: 'Home Base Request (old)',
    where_are_you_request: '"Where are you?" Request (old)',
    location_request: 'Location Request',
    friend_location_request: 'Friend Location Request',
  };

  const panelItems = [
    { id: 'growth', label: 'Growth', icon: TrendingUp },
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'activity', label: 'Recent Activity', icon: TrendingUp },
    { id: 'emailTemplates', label: 'Email Templates', icon: Mail },
  ];

  const StatCard = ({ icon: Icon, label, value, sublabel, color }) => {
    return (
      <div className="bg-surface rounded-xl border border-gray-200 p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-gray-500 mb-1">{label}</p>
            <p className="text-3xl font-bold text-gray-900">{value}</p>
            {sublabel && <p className="text-xs text-gray-400 mt-2">{sublabel}</p>}
          </div>
          <div className={`p-2.5 rounded-xl ${color}`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-paper p-6 md:p-0">
      <div className={TABLE_PAGE_WIDTH}>
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-[#111827] dark:bg-[#30363d] rounded-xl">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display text-4xl leading-tight text-ink">Admin Dashboard</h1>
            <p className="text-gray-500">Platform insights and management</p>
          </div>
        </div>

        <PausedSenders users={allUsers} />

        <div className="grid grid-cols-1 lg:grid-cols-[13rem_minmax(0,1fr)] items-start gap-6">
          {/* Side Panel Navigation */}
          <div className="bg-surface rounded-xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h3 className="font-medium text-gray-900 text-sm">Dashboard</h3>
            </div>
            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {panelItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSelectedPanel(item.id)}
                  className={`w-full flex items-center gap-3 text-start px-3 py-2.5 rounded-lg text-sm transition-colors ${
                    selectedPanel === item.id
                      ? 'bg-red-50 text-brand font-medium'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main Content Panel */}
          <div className="min-w-0">
            {selectedPanel === 'growth' && currentUser?.role === 'admin' && <GrowthPanel />}

            {selectedPanel === 'overview' && (
              <div className="bg-surface rounded-xl border border-gray-200 p-6">
                <h3 className="font-medium text-gray-900 mb-6 flex items-center gap-2">
                  <Activity className="w-5 h-5" /> Overview
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4">
                  <StatCard
                    icon={Users}
                    label="Total Users"
                    value={analytics.totalUsers}
                    sublabel={`${analytics.activeUsers} active in last 30 days`}
                    color="bg-blue-500"
                  />
                  <StatCard
                    icon={Mail}
                    label="Total Subscribers"
                    value={analytics.totalSubscribers}
                    sublabel={`${analytics.subscribersLast7Days} added in last 7 days`}
                    color="bg-brand"
                  />
                  <StatCard
                    icon={Globe}
                    label="Countries Visited"
                    value={analytics.uniqueCountries}
                    sublabel={`${analytics.uniqueCities} unique cities`}
                    color="bg-green-500"
                  />
                  <StatCard
                    icon={TrendingUp}
                    label="Avg Subscribers per User"
                    value={analytics.avgSubscribersPerUser}
                    sublabel="Lifetime average"
                    color="bg-purple-500"
                  />
                </div>
              </div>
            )}

            {selectedPanel === 'activity' && (
              <div className="bg-surface rounded-xl border border-gray-200 p-6">
                <h3 className="font-medium text-gray-900 mb-6 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" /> Recent Activity
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-surface rounded-xl border border-gray-200 p-6">
                    <h3 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
                      <Activity className="w-4 h-4" /> Trip Growth
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Last 7 days</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.tripsLast7Days}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Last 30 days</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.tripsLast30Days}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">All time</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.totalTrips}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface rounded-xl border border-gray-200 p-6">
                    <h3 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
                      <Mail className="w-4 h-4" /> Subscriber Growth
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Last 7 days</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.subscribersLast7Days}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Last 30 days</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.subscribersLast30Days}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">All time</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.totalSubscribers}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface rounded-xl border border-gray-200 p-6">
                    <h3 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
                      <Globe className="w-4 h-4" /> Top Countries
                    </h3>
                    <div className="space-y-2">
                      {analytics.topCountries.map(([country, count], idx) => (
                        <div key={country} className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">{idx + 1}. {country}</span>
                          <span className="text-sm font-medium text-gray-900">{count} trips</span>
                        </div>
                      ))}
                      {analytics.topCountries.length === 0 && (
                        <p className="text-sm text-gray-400 text-center py-4">No trips yet</p>
                      )}
                    </div>
                  </div>

                  <div className="bg-surface rounded-xl border border-gray-200 p-6">
                    <h3 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
                      <Users className="w-4 h-4" /> User Stats
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Total users</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.totalUsers}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Active (last 30 days)</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.activeUsers}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Avg subscribers per user</span>
                        <span className="text-lg font-semibold text-gray-900">{analytics.avgSubscribersPerUser}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {selectedPanel === 'emailTemplates' && (
              <div className="grid grid-cols-1 min-[1100px]:grid-cols-[16rem_minmax(0,1fr)] items-start gap-6">
                <div className="bg-surface rounded-xl border border-gray-200 overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-gray-100 bg-gray-50">
                    <h3 className="font-medium text-gray-900 text-sm">Templates</h3>
                  </div>
                  <div className="overflow-y-auto flex-1 p-2 space-y-1 max-h-96">
                    {isTemplatesLoading ? (
                      <div className="p-4 text-sm text-gray-400 text-center">Loading...</div>
                    ) : (
                      templates.map(template => (
                        <button
                          key={template.id}
                          onClick={() => { setSelectedTemplate(template); setSelectedBuiltIn(null); }}
                          className={`w-full text-start px-3 py-2.5 rounded-lg text-sm transition-colors ${
                            !selectedBuiltIn && selectedTemplate?.id === template.id
                              ? 'bg-red-50 text-brand font-medium'
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {templateLabels[template.name] || template.name}
                        </button>
                      ))
                    )}
                  </div>
                  <div className="p-4 border-y border-gray-100 bg-gray-50">
                    <h3 className="font-medium text-gray-900 text-sm">Built-in emails</h3>
                    <p className="text-xs text-gray-500">Posts, reminders and digests. Preview only.</p>
                  </div>
                  <div className="p-2 space-y-1">
                    {BUILT_IN_EMAILS.map(email => (
                      <button
                        key={email.id}
                        onClick={() => setSelectedBuiltIn(email)}
                        className={`w-full text-start px-3 py-2.5 rounded-lg text-sm transition-colors ${
                          selectedBuiltIn?.id === email.id
                            ? 'bg-red-50 text-brand font-medium'
                            : 'text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {email.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-surface rounded-xl border border-gray-200 p-6 overflow-y-auto">
                  {selectedBuiltIn ? (
                    <BuiltInEmailPreview email={selectedBuiltIn} />
                  ) : (
                    <EmailTemplateViewer
                      key={selectedTemplate?.id}
                      template={selectedTemplate}
                      onSave={(data) => updateTemplateMutation.mutate(data)}
                      isSaving={updateTemplateMutation.isPending}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}