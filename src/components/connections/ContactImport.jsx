import { useState, useRef } from 'react';
import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';
import { Mail, Upload, Loader2, RefreshCw, ArrowRight, Smartphone } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { parseContactsFile } from '@/lib/contactsFile';

// iCloud link to the "Waldo Contacts" Shortcut (docs/ios-contacts-shortcut.md).
// Until it's set, iPhones don't see the option.
const IOS_SHORTCUT_URL = import.meta.env.VITE_IOS_SHORTCUT_URL;
const SHORTCUT_ADDED = 'waldo_contacts_shortcut_added';

const isIOS = () => typeof navigator !== 'undefined'
  && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
// The Contact Picker API: Chrome on Android (Safari only behind a flag).
const hasContactPicker = () => typeof navigator !== 'undefined' && 'contacts' in navigator && 'select' in navigator.contacts;

const SOURCE_LABELS = { google: 'Google', iphone: 'iPhone', android: 'Phone', file: 'Files' };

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
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [shortcutAdded, setShortcutAdded] = useState(() => {
    try { return localStorage.getItem(SHORTCUT_ADDED) === '1'; } catch { return false; }
  });
  const fileInputRef = useRef(null);

  const total = saved?.contacts.length || 0;
  const google = saved?.imports?.google;
  const iphone = saved?.imports?.iphone;
  const showPicker = hasContactPicker();
  const showShortcut = !showPicker && isIOS() && !!IOS_SHORTCUT_URL;

  // Android: the browser's own contact list; you tick who to bring in.
  const handlePhonePicker = async () => {
    setIsPhoneLoading(true);
    try {
      const picked = await navigator.contacts.select(['name', 'email'], { multiple: true });
      const contacts = picked.flatMap((p) => (p.email || []).map((email) => ({ name: p.name?.[0] || '', email })));
      if (!picked.length) return; // closed without choosing
      if (!contacts.length) {
        toast.info('None of those contacts have an email address.');
        return;
      }
      const { data } = await waldo.functions.invoke('googleContacts', { action: 'save', source: 'android', contacts });
      onImported(data.imported ?? contacts.length);
    } catch (err) {
      toast.error(err.message || "Couldn't read your contacts. Please try again.");
    } finally {
      setIsPhoneLoading(false);
    }
  };

  // iPhone: the Shortcut reads the address book, sends it to Waldo
  // (functions/contactsShortcut) and opens Connections again.
  const markShortcutAdded = () => {
    try { localStorage.setItem(SHORTCUT_ADDED, '1'); } catch { /* private mode */ }
    setShortcutAdded(true);
  };

  const handleShortcutSync = async () => {
    setIsPhoneLoading(true);
    try {
      const { data } = await waldo.functions.invoke('contactsShortcut', { action: 'token' });
      window.location.href = data.run_url;
    } catch (err) {
      toast.error(err.message || "Couldn't start the sync. Please try again.");
    } finally {
      // Shortcuts takes over the screen; don't leave the button spinning when they come back.
      setTimeout(() => setIsPhoneLoading(false), 1500);
    }
  };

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
                  {Object.entries(SOURCE_LABELS)
                    .filter(([key]) => saved?.imports?.[key])
                    .map(([key, label]) => `${label}, ${shortDate(saved.imports[key].imported_at)}`)
                    .join(' · ')}
                </div>
              </div>
              <Button onClick={onChooseContacts} className="w-full gap-2 bg-brand hover:bg-brand-dark">
                Choose people to add <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          )}

          <div className="space-y-3">
            {showPicker && (
              <Button
                variant="outline"
                className="w-full justify-start gap-3 h-14"
                onClick={handlePhonePicker}
                disabled={isPhoneLoading}
              >
                <div className="w-8 h-8 bg-green-50 rounded-full flex items-center justify-center border">
                  {isPhoneLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4 text-green-600" />}
                </div>
                <div className="text-left">
                  <div className="font-medium">Choose from this phone</div>
                  <div className="text-xs text-gray-500">Pick people from your phone's contacts</div>
                </div>
              </Button>
            )}

            {showShortcut && !shortcutAdded && (
              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 shrink-0 bg-blue-50 rounded-full flex items-center justify-center border">
                    <Smartphone className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-medium text-sm">Import your iPhone contacts</div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      Safari can't read your contacts, so Waldo uses a Shortcut instead. Add it once (tap <b>Add Shortcut</b>), then come back here.
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" onClick={markShortcutAdded}>
                    <a href={IOS_SHORTCUT_URL} target="_blank" rel="noopener noreferrer">1. Get the Shortcut</a>
                  </Button>
                  <Button onClick={() => { markShortcutAdded(); handleShortcutSync(); }} disabled={isPhoneLoading} className="bg-brand hover:bg-brand-dark">
                    {isPhoneLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : '2. Sync contacts'}
                  </Button>
                </div>
              </div>
            )}

            {showShortcut && shortcutAdded && (
              <div className="space-y-1">
                <Button
                  variant="outline"
                  className="w-full justify-start gap-3 h-14"
                  onClick={handleShortcutSync}
                  disabled={isPhoneLoading}
                >
                  <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center border">
                    {isPhoneLoading ? <Loader2 className="w-4 h-4 animate-spin" />
                      : iphone ? <RefreshCw className="w-4 h-4 text-blue-600" />
                      : <Smartphone className="w-4 h-4 text-blue-600" />}
                  </div>
                  <div className="text-left">
                    <div className="font-medium">{iphone ? 'Refresh iPhone contacts' : 'Sync iPhone contacts'}</div>
                    <div className="text-xs text-gray-500">Runs the Waldo Contacts Shortcut</div>
                  </div>
                </Button>
                <a href={IOS_SHORTCUT_URL} target="_blank" rel="noopener noreferrer" className="block text-xs text-gray-500 hover:underline px-1">
                  Don't have the Shortcut? Get it here
                </a>
              </div>
            )}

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
                <div className="text-xs text-gray-500">vCard (.vcf), CSV or text file with email addresses</div>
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
