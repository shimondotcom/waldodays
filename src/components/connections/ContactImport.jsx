import { useState, useRef } from 'react';
import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';
import { Mail, Upload, Loader2, RefreshCw, ArrowRight } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { parseContactsFile } from '@/lib/contactsFile';

const shortDate = (iso) => (iso
  ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : '');

// Step 1 of 2: bring contacts into Waldo. Importing only saves them (names and
// email addresses); nobody is added or contacted. Step 2 is ContactPicker
// ("Add from contacts"), where you choose who to add.
export default function ContactImport({ open, onOpenChange, saved, onImported, onChooseContacts }) {
  const [isUploading, setIsUploading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const fileInputRef = useRef(null);

  const total = saved?.contacts.length || 0;
  const google = saved?.imports?.google;
  const file = saved?.imports?.file;

  const handleFileUpload = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setIsUploading(true);
    try {
      const parsed = parseContactsFile(await f.text(), f.name);
      if (!parsed.length) {
        toast.info('No email addresses were found in that file.');
        return;
      }
      const { data } = await waldo.functions.invoke('googleContacts', { action: 'save', contacts: parsed });
      onImported(data.imported ?? parsed.length);
    } catch (err) {
      toast.error(err.message || "Couldn't import that file. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  // Sends you to Google to allow read-only access to your contacts; Google
  // returns to /google/callback, which saves them and comes back to Connections.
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

  const clearSaved = async () => {
    setIsClearing(true);
    try {
      await waldo.functions.invoke('googleContacts', { action: 'clear' });
      onImported(null);
      toast.success('Your imported contacts were removed from Waldo.');
    } catch (err) {
      toast.error(err.message || "Couldn't remove them. Please try again.");
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import contacts</DialogTitle>
          <DialogDescription>
            Bring your contacts into Waldo. Nobody is added or contacted: you choose who to add afterwards, and can come back for more anytime.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {saved === undefined && (
            <div className="flex items-center gap-2 text-sm text-gray-500 px-1">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking your imported contacts…
            </div>
          )}

          {total > 0 && (
            <div className="rounded-lg border bg-gray-50 p-4 space-y-3">
              <div>
                <div className="font-medium text-sm">{total} contact{total === 1 ? '' : 's'} imported</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {[google && `Google, ${shortDate(google.imported_at)}`, file && `Files, ${shortDate(file.imported_at)}`].filter(Boolean).join(' · ')}
                </div>
              </div>
              <Button onClick={onChooseContacts} className="w-full gap-2 bg-brand hover:bg-brand-dark">
                Choose people to add <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          )}

          <div className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start gap-3 h-14"
              onClick={handleGoogleImport}
              disabled={isGoogleLoading}
            >
              <div className="w-8 h-8 bg-surface rounded-full flex items-center justify-center border">
                {isGoogleLoading ? <Loader2 className="w-4 h-4 animate-spin" />
                  : google ? <RefreshCw className="w-4 h-4 text-red-500" />
                  : <Mail className="w-4 h-4 text-red-500" />}
              </div>
              <div className="text-left">
                <div className="font-medium">{google ? 'Refresh from Google' : 'Import from Google Contacts'}</div>
                <div className="text-xs text-gray-500">
                  {google ? 'Get your latest Google contacts' : "Your contacts and people you've emailed"}
                </div>
              </div>
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start gap-3 h-14"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-gray-600" />}
              </div>
              <div className="text-left">
                <div className="font-medium">Import from a file</div>
                <div className="text-xs text-gray-500">CSV or text file with email addresses</div>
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

          {total > 0 && (
            <button
              onClick={clearSaved}
              disabled={isClearing}
              className="text-xs text-gray-500 hover:text-red-600 hover:underline disabled:opacity-50"
            >
              {isClearing ? 'Removing…' : 'Remove imported contacts from Waldo'}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
