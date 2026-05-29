import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPageUrl } from '../utils';
import { Shield, Mail } from 'lucide-react';
import EmailTemplateViewer from '../components/admin/EmailTemplateViewer';
import { toast } from "sonner";

export default function AdminDashboard() {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const queryClient = useQueryClient();

  const { data: currentUser, isLoading: isUserLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
    retry: false,
  });

  useEffect(() => {
    if (!isUserLoading && (!currentUser || currentUser.role !== 'admin')) {
      window.location.href = createPageUrl('Home');
    }
  }, [currentUser, isUserLoading]);

  const { data: templates = [], isLoading: isTemplatesLoading } = useQuery({
    queryKey: ['emailTemplates'],
    queryFn: () => base44.entities.EmailTemplate.list('name', 100),
    enabled: currentUser?.role === 'admin',
    select: (data) => data.filter(t => ['location_update_email', 'next_location_reminder', 'invite_email', 'location_request'].includes(t.name)),
  });

  const updateTemplateMutation = useMutation({
    mutationFn: (data) => base44.entities.EmailTemplate.update(data.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
      toast.success("Template saved");
    },
    onError: (error) => toast.error(`Failed to save: ${error.message}`),
  });

  if (isUserLoading || !currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-gray-800 rounded-full animate-spin" />
      </div>
    );
  }

  const templateLabels = {
    location_update_email: 'Location Update',
    next_location_reminder: 'End of Trip Reminder',
    invite_email: 'Invite Email',
    location_request: 'Location Request',
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-gray-900 rounded-xl">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Admin</h1>
            <p className="text-gray-500">Manage your email templates</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-220px)]">
          {/* Template List */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h3 className="font-medium text-gray-900 flex items-center gap-2 text-sm">
                <Mail className="w-4 h-4" /> Email Templates
              </h3>
            </div>
            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {isTemplatesLoading ? (
                <div className="p-4 text-sm text-gray-400 text-center">Loading...</div>
              ) : (
                templates.map(template => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      selectedTemplate?.id === template.id
                        ? 'bg-red-50 text-[#E53935] font-medium'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {templateLabels[template.name] || template.name}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Editor */}
          <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 p-6 overflow-y-auto">
            <EmailTemplateViewer
              key={selectedTemplate?.id}
              template={selectedTemplate}
              onSave={(data) => updateTemplateMutation.mutate(data)}
              isSaving={updateTemplateMutation.isPending}
            />
          </div>
        </div>
      </div>
    </div>
  );
}