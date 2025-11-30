import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import { Shield, Mail, AlertCircle, LayoutTemplate, Users, UserPlus, Loader2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import EmailTemplateViewer from '../components/admin/EmailTemplateViewer';
import { toast } from "sonner";

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('templates'); // templates, waitlist
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const queryClient = useQueryClient();

  // 1. Auth & Role Check
  const { data: currentUser, isLoading: isUserLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
    retry: false,
  });

  useEffect(() => {
    if (!isUserLoading && (!currentUser || currentUser.role !== 'admin')) {
      // Redirect non-admins to home
      window.location.href = createPageUrl('Home');
    }
  }, [currentUser, isUserLoading]);

  // 2. Fetch Templates
  const { data: templates = [], isLoading: isTemplatesLoading } = useQuery({
    queryKey: ['emailTemplates'],
    queryFn: () => base44.entities.EmailTemplate.list('name', 100),
    enabled: currentUser?.role === 'admin',
  });

  // 2.5 Fetch Waitlist
  const { data: waitlist = [], isLoading: isWaitlistLoading } = useQuery({
    queryKey: ['waitlist'],
    queryFn: () => base44.entities.Waitlist.filter({ status: 'pending' }, '-created_date', 100),
    enabled: currentUser?.role === 'admin',
  });

  // 3. Update Mutation
  const updateTemplateMutation = useMutation({
    mutationFn: (data) => base44.entities.EmailTemplate.update(data.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
      toast.success("Template updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update: ${error.message}`);
    }
    });

    // 4. Invite from Waitlist Mutation
    const inviteWaitlistMutation = useMutation({
    mutationFn: async (waitlistEntry) => {
      // 1. Call inviteUser
      const { data } = await base44.functions.invoke('inviteUser', {
        email: waitlistEntry.email
      });
      if (data.error) throw new Error(data.error);

      // 2. Update waitlist status
      await base44.entities.Waitlist.update(waitlistEntry.id, { status: 'invited' });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist'] });
      toast.success("Invitation sent successfully");
    },
    onError: (error) => {
      toast.error(`Failed to invite: ${error.message}`);
    }
    });

    if (isUserLoading || !currentUser || currentUser.role !== 'admin') {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="animate-pulse flex flex-col items-center">
        <div className="h-8 w-8 bg-gray-200 rounded-full mb-4"></div>
        <div className="h-4 w-32 bg-gray-200 rounded"></div>
      </div>
    </div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-gray-900 rounded-xl">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-500">Manage system settings and email templates</p>
          </div>
        </div>

        <div className="flex gap-4 mb-6">
                <Button
                  variant={activeTab === 'templates' ? 'default' : 'outline'}
                  onClick={() => setActiveTab('templates')}
                  className="gap-2"
                >
                  <Mail className="w-4 h-4" /> Templates
                </Button>
                <Button
                  variant={activeTab === 'waitlist' ? 'default' : 'outline'}
                  onClick={() => setActiveTab('waitlist')}
                  className="gap-2"
                >
                  <Users className="w-4 h-4" /> Waitlist
                  {waitlist.length > 0 && (
                    <span className="ml-1 bg-red-100 text-red-600 text-xs px-2 py-0.5 rounded-full">
                      {waitlist.length}
                    </span>
                  )}
                </Button>
                <div className="ml-auto">
                   <Button
                    variant="outline"
                    onClick={() => window.location.href = '/NotFound'}
                    className="gap-2"
                  >
                    <AlertCircle className="w-4 h-4" /> Test 404
                  </Button>
                </div>
              </div>

              {activeTab === 'templates' && (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-250px)]">
                  {/* Sidebar / List */}
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-gray-100 bg-gray-50">
                      <h3 className="font-medium text-gray-900 flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        Templates
                      </h3>
                    </div>
                    <div className="overflow-y-auto flex-1 p-2 space-y-1">
                      {isTemplatesLoading ? (
                        <div className="p-4 text-sm text-gray-400 text-center">Loading...</div>
                      ) : templates.length === 0 ? (
                         <div className="p-4 text-sm text-gray-400 text-center">No templates found.</div>
                      ) : (
                        templates.map(template => (
                          <button
                            key={template.id}
                            onClick={() => setSelectedTemplate(template)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                              selectedTemplate?.id === template.id 
                                ? 'bg-blue-50 text-blue-700 font-medium' 
                                : 'text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            {template.name}
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Main Content / Editor */}
                  <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 p-6 overflow-y-auto">
                    <EmailTemplateViewer 
                      key={selectedTemplate?.id}
                      template={selectedTemplate} 
                      onSave={(data) => updateTemplateMutation.mutate(data)}
                      isSaving={updateTemplateMutation.isPending}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'waitlist' && (
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div className="p-6 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900">Waitlist Requests</h2>
                    <p className="text-sm text-gray-500">Manage and invite users from the waitlist</p>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {isWaitlistLoading ? (
                      <div className="p-8 text-center text-gray-500">Loading waitlist...</div>
                    ) : waitlist.length === 0 ? (
                      <div className="p-8 text-center text-gray-500">No pending waitlist requests.</div>
                    ) : (
                      waitlist.map((entry) => (
                        <div key={entry.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                          <div>
                            <div className="font-medium text-gray-900">{entry.email}</div>
                            <div className="text-xs text-gray-500">
                              Joined: {new Date(entry.created_date).toLocaleDateString()}
                            </div>
                          </div>
                          <Button 
                            onClick={() => inviteWaitlistMutation.mutate(entry)}
                            disabled={inviteWaitlistMutation.isPending}
                            size="sm"
                            className="bg-[#E53935] hover:bg-[#D32F2F]"
                          >
                            {inviteWaitlistMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                              <>
                                <UserPlus className="w-4 h-4 mr-2" />
                                Invite
                              </>
                            )}
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
      </div>
    </div>
  );
}