import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Eye, Code, Save, Undo } from 'lucide-react';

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

  // Simple variable substitution for preview
  const getPreviewContent = () => {
    let content = editedTemplate.body || '';
    // Replace common variables with mock data for preview
    const mockData = {
      "{{name}}": "John Doe",
      "{{url}}": "https://waldo.app/link/xyz",
      "{{sender_name}}": "Jane Smith"
    };
    
    Object.keys(mockData).forEach(key => {
      content = content.replaceAll(key, mockData[key]);
    });
    
    return content;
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
            <Undo className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!hasChanges || isSaving}
            className="bg-[#E53935] hover:bg-[#D32F2F]"
          >
            <Save className="w-4 h-4 mr-2" />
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
              <CardContent className="p-6 bg-white min-h-[400px]">
                <div 
                  className="prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: getPreviewContent() }} 
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}