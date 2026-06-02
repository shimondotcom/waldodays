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
      "{{sender_name}}": "Jane Smith",
      "{{recipient_name}}": "John Doe",
      "{{user_name}}": "Jane Smith",
      "{{city}}": "Paris",
      "{{country}}": "France",
      "{{duration}}": "7 days",
      "{{date_range}}": "Jun 1 - Jun 7",
      "{{unsubscribe_url}}": "#",
      "{{image_url}}": "",
    };
    
    Object.keys(mockData).forEach(key => {
      content = content.replaceAll(key, mockData[key]);
    });

    // Wrap with the same Waldo branded template used when actually sending
    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f9f9f9;font-family:sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9f9f9;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #f3f4f6;text-align:center;">
              <a href="https://www.waldo.community/" target="_blank"><img src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" alt="Waldo" style="height:48px;" /></a>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #f3f4f6;text-align:center;color:#9ca3af;font-size:12px;line-height:1.8;">
              <a href="https://www.waldo.community/" style="color:#9ca3af;text-decoration:underline;font-weight:500;">www.waldo.community</a><br/>
              © ${new Date().getFullYear()} The Waldo Community Company<br/>
              401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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