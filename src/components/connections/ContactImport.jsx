import React, { useState, useRef, useEffect } from 'react';
import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';
import { Mail, Upload, Loader2, Users, RefreshCw } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

export default function ContactImport({ open, onOpenChange, onImport, isImporting, initialContacts, existingEmails }) {
  const [contacts, setContacts] = useState([]);
  const [selectedContacts, setSelectedContacts] = useState(new Set());
  const [step, setStep] = useState('choose'); // 'choose', 'select'
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const fileInputRef = useRef(null);
  // Contacts saved from your last Google import (googleContacts 'list').
  const [saved, setSaved] = useState(null); // null while loading: { contacts, saved_at }
  const [isClearing, setIsClearing] = useState(false);

  const isAdded = (email) => !!existingEmails?.has(email.trim().toLowerCase());

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    waldo.functions.invoke('googleContacts', { action: 'list' })
      .then(({ data }) => { if (!cancelled) setSaved({ contacts: data.contacts || [], saved_at: data.saved_at }); })
      .catch(() => { if (!cancelled) setSaved({ contacts: [], saved_at: null }); });
    return () => { cancelled = true; };
  }, [open, initialContacts]);

  const openSaved = () => {
    setContacts(saved.contacts);
    setSelectedContacts(new Set());
    setStep('select');
  };

  const clearSaved = async () => {
    setIsClearing(true);
    try {
      await waldo.functions.invoke('googleContacts', { action: 'clear' });
      setSaved({ contacts: [], saved_at: null });
      toast.success('Saved Google contacts removed.');
    } catch (err) {
      toast.error(err.message || "Couldn't remove them. Please try again.");
    } finally {
      setIsClearing(false);
    }
  };

  // Contacts brought back from Google (see GoogleCallback.jsx): go straight to picking.
  useEffect(() => {
    if (open && initialContacts?.length) {
      setContacts(initialContacts);
      setSelectedContacts(new Set());
      setStep('select');
    }
  }, [open, initialContacts]);

  const filteredContacts = contacts.filter(c => 
    c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    const text = await file.text();
    const parsed = parseContactsFile(text, file.name);
    setContacts(parsed);
    setSelectedContacts(new Set());
    setStep('select');
    setIsLoading(false);
  };

  const parseContactsFile = (text, filename) => {
    const contacts = [];
    const lines = text.split('\n');
    
    // Try to detect CSV format
    if (filename.endsWith('.csv')) {
      const headers = lines[0]?.toLowerCase().split(',').map(h => h.trim().replace(/"/g, ''));
      
      // Google CSV handling: Look for email columns that aren't "Type" columns
      const emailIndices = headers.reduce((acc, h, i) => {
        if ((h.includes('email') || h.includes('e-mail') || h === 'mail') && !h.includes('type')) {
          acc.push(i);
        }
        return acc;
      }, []);

      // Name column detection
      let nameIdx = headers.findIndex(h => h === 'name' || h === 'full name' || h === 'display name');
      if (nameIdx === -1) {
        nameIdx = headers.findIndex(h => 
          (h.includes('name') || h.includes('first')) && 
          !h.includes('type') && 
          !h.includes('yomi')
        );
      }
      
      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        
        // Try to find a valid email in any of the candidate columns
        let email = '';
        for (const idx of emailIndices) {
          const val = values[idx]?.trim().replace(/"/g, '');
          if (val && val.includes('@')) {
            email = val;
            break;
          }
        }

        const name = values[nameIdx]?.trim().replace(/"/g, '') || '';
        
        if (email && email.includes('@') && !contacts.some(c => c.email === email)) {
          contacts.push({ email, name: name || email.split('@')[0] });
        }
      }
    } else {
      // Try to extract emails from any text
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const matches = text.match(emailRegex) || [];
      matches.forEach(email => {
        if (!contacts.find(c => c.email === email)) {
          contacts.push({ email, name: email.split('@')[0] });
        }
      });
    }
    
    return contacts;
  };

  const parseCSVLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current);
    return result;
  };

  // Sends you to Google to allow read-only access to your contacts; Google
  // returns to /google/callback, which brings the list back to this dialog.
  const handleGoogleImport = async () => {
    setIsGoogleLoading(true);
    try {
      const { data } = await waldo.functions.invoke('googleContacts', { action: 'start' });
      window.location.href = data.auth_url;
    } catch (err) {
      setIsGoogleLoading(false);
      toast.error(err.message || "Couldn't reach Google. Please try again.");
    }
  };

  const toggleContact = (email) => {
    if (isAdded(email)) return;
    const newSelected = new Set(selectedContacts);
    if (newSelected.has(email)) {
      newSelected.delete(email);
    } else {
      newSelected.add(email);
    }
    setSelectedContacts(newSelected);
  };

  const selectable = filteredContacts.filter(c => !isAdded(c.email));
  const allSelected = selectable.length > 0 && selectable.every(c => selectedContacts.has(c.email));
  const addedCount = contacts.filter(c => isAdded(c.email)).length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedContacts(new Set());
    } else {
      setSelectedContacts(new Set(selectable.map(c => c.email)));
    }
  };

  const handleImport = () => {
    const contactsToImport = contacts.filter(c => selectedContacts.has(c.email));
    onImport(contactsToImport);
  };

  const handleClose = () => {
    setStep('choose');
    setContacts([]);
    setSelectedContacts(new Set());
    setSearchQuery('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {step === 'choose' ? 'Import Contacts' : `Select Contacts (${contacts.length} found)`}
          </DialogTitle>
        </DialogHeader>

        {step === 'choose' && (
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-500">
              Import contacts from your email or upload a file. You can then select which contacts to add.
            </p>
            
            <div className="space-y-3">
              {saved === null && (
                <div className="flex items-center gap-2 text-sm text-gray-500 h-14 px-3">
                  <Loader2 className="w-4 h-4 animate-spin" /> Looking for your saved contacts…
                </div>
              )}
              {saved?.contacts.length > 0 && (
                <Button
                  variant="outline"
                  className="w-full justify-start gap-3 h-14 border-brand/40"
                  onClick={openSaved}
                >
                  <div className="w-8 h-8 bg-surface rounded-full flex items-center justify-center border">
                    <Users className="w-4 h-4 text-brand" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium">Your Google contacts ({saved.contacts.length})</div>
                    <div className="text-xs text-gray-500">
                      Saved {saved.saved_at ? new Date(saved.saved_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''} · pick more people to add
                    </div>
                  </div>
                </Button>
              )}

              <Button
                variant="outline"
                className="w-full justify-start gap-3 h-14"
                onClick={handleGoogleImport}
                disabled={isGoogleLoading}
              >
                <div className="w-8 h-8 bg-surface rounded-full flex items-center justify-center border">
                  {isGoogleLoading ? <Loader2 className="w-4 h-4 animate-spin" />
                    : saved?.contacts.length ? <RefreshCw className="w-4 h-4 text-red-500" />
                    : <Mail className="w-4 h-4 text-red-500" />}
                </div>
                <div className="text-left">
                  <div className="font-medium">{saved?.contacts.length ? 'Refresh from Google' : 'Google Contacts'}</div>
                  <div className="text-xs text-gray-500">
                    {saved?.contacts.length ? 'Get your latest contacts from Google' : "Your contacts and people you've emailed"}
                  </div>
                </div>
              </Button>

              <Button
                variant="outline"
                className="w-full justify-start gap-3 h-14"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
              >
                <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-gray-600" />
                  )}
                </div>
                <div className="text-left">
                  <div className="font-medium">Upload File</div>
                  <div className="text-xs text-gray-500">CSV or text file with emails</div>
                </div>
              </Button>
              
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.vcf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {saved?.contacts.length > 0 && (
              <button
                onClick={clearSaved}
                disabled={isClearing}
                className="text-xs text-gray-500 hover:text-red-600 hover:underline disabled:opacity-50"
              >
                {isClearing ? 'Removing…' : 'Remove saved Google contacts from Waldo'}
              </button>
            )}
          </div>
        )}

        {step === 'select' && (
          <>
            <div className="space-y-3 flex-1 overflow-hidden flex flex-col">
              <Input
                placeholder="Search contacts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              
              <div className="flex items-center justify-between text-sm">
                <button 
                  onClick={toggleAll}
                  className="text-brand hover:underline"
                >
                  {allSelected ? 'Deselect All' : 'Select All'}
                </button>
                <span className="text-gray-500">
                  {selectedContacts.size} selected{addedCount > 0 ? ` · ${addedCount} already added` : ''}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
                {filteredContacts.map((contact) => {
                  const added = isAdded(contact.email);
                  return (
                    <div
                      key={contact.email}
                      onClick={() => toggleContact(contact.email)}
                      className={added ? "flex items-center gap-3 p-3 rounded-lg opacity-60" : "flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer"}
                    >
                      <Checkbox
                        checked={added || selectedContacts.has(contact.email)}
                        disabled={added}
                        onCheckedChange={() => toggleContact(contact.email)}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{contact.name}</div>
                        <div className="text-xs text-gray-500 truncate">{contact.email}</div>
                      </div>
                      {added && <span className="text-xs text-gray-500 shrink-0">Added</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => setStep('choose')}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={handleImport}
                disabled={selectedContacts.size === 0 || isImporting}
                className="flex-1 bg-brand hover:bg-brand-dark"
              >
                {isImporting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                Add {selectedContacts.size} Contact{selectedContacts.size !== 1 ? 's' : ''}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}