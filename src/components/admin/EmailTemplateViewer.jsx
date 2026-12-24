import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Eye, Code, Save, Undo } from 'lucide-react';
import { fillTemplate, renderLayout } from '../../../supabase/functions/_shared/emailLayout.js';

export default function EmailTemplateViewer({ template, onSave, isSaving }) {
  const [editedTemplate, setEditedTemplate] = useState(template);
  const [activeTab, setActiveTab] = useState("preview");

  useEffect(() => {
    setEditedTemplate(template);
  }, [template]);

  const handleSave = () => {
    onSave(editedTemplate);
  };

  const hasChanges = JSON.stringify(template) !== JSON.stringify(editedTemplate);

  if (!template || !editedTemplate) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
        Select a template to view and edit
      </div>
    );
  }

  // Fill the template with sample data and wrap it in the same layout the
  // edge functions use when sending (supabase/functions/_shared/emailLayout.js).
  const getPreviewContent = () => {
    const sample = {
      name: 'Miguel Lee',
      url: 'https://waldodays.com/u/example',
      sender_name: 'Maya Cohen',
      recipient_name: 'Miguel',
      user_name: 'Maya Cohen',
      first_name: 'Maya',
      inviter_name: 'Maya Cohen',
      inviter_first_name: 'Maya',
      signup_url: '#',
      requester_name: 'Maya Cohen',
      friend_first_name: 'Miguel',
      city: 'Lisbon',
      country: 'Portugal',
      duration: '6 nights',
      date_range: 'Jun 1 – Jun 7',
      unsubscribe_url: '#',
      submit_url: '#',
      app_url: 'https://waldodays.com',
      email: 'sam@example.com',
      image_url: '',
    };
    return renderLayout(fillTemplate(editedTemplate.body || '', sample), {
      siteUrl: window.location.origin,
      logoUrl: '/waldo-logo.png',
      unsubscribeUrl: '#',
    });
  };

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{editedTemplate.name}</h2>
          <p className="text-sm text-gray-500">{editedTemplate.description}</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => setEditedTemplate(template)}
            disabled={!hasChanges}
          >
            <Undo className="w-4 h-4 me-2" />
            Reset
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!hasChanges || isSaving}
            className="bg-brand hover:bg-brand-dark"
          >
            <Save className="w-4 h-4 me-2" />
            Save Changes
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="subject">Subject Line</Label>
          <Input 
            id="subject" 
            value={editedTemplate.subject} 
            onChange={(e) => setEditedTemplate({...editedTemplate, subject: e.target.value})}
            className="font-medium"
          />
        </div>

        {editedTemplate.variables && editedTemplate.variables.length > 0 && (
          <div className="flex gap-2 items-center text-sm text-gray-500">
            <span>Available variables:</span>
            {editedTemplate.variables.map(v => (
              <Badge key={v} variant="secondary" className="font-mono text-xs">{v}</Badge>
            ))}
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <TabsList>
            <TabsTrigger value="edit" className="gap-2"><Code className="w-4 h-4" /> Edit</TabsTrigger>
            <TabsTrigger value="preview" className="gap-2"><Eye className="w-4 h-4" /> Preview</TabsTrigger>
          </TabsList>
          
          <TabsContent value="edit" className="flex-1 mt-4">
            <Textarea 
              value={editedTemplate.body} 
              onChange={(e) => setEditedTemplate({...editedTemplate, body: e.target.value})}
              className="min-h-[400px] font-mono text-sm"
              placeholder="<html>...</html>"
            />
          </TabsContent>
          
          <TabsContent value="preview" className="flex-1 mt-4">
            <Card>
              <CardHeader className="pb-4 border-b">
                <CardDescription>To: example@user.com</CardDescription>
                <CardTitle className="text-lg font-medium">Subject: {editedTemplate.subject}</CardTitle>
              </CardHeader>
              <CardContent className="p-0 bg-gray-100 min-h-[400px]">
                <iframe
                  srcDoc={getPreviewContent()}
                  style={{ width: '100%', minHeight: '500px', border: 'none', borderRadius: '0 0 8px 8px' }}
                  title="Email Preview"
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}