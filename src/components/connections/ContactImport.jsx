import { useState, useRef } from 'react';
import { waldo } from '@/api/waldoClient';
import { toast } from 'sonner';
import { Mail, Upload, Loader2, RefreshCw, ArrowRight, Smartphone, Plus, X } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { parseContactsFile } from '@/lib/contactsFile';
import { isNativeApp } from '@/lib/native';
import { syncPhoneContacts } from '@/lib/deviceContacts';

// The Contact Picker API: Chrome on Android (Safari only behind a flag).
const hasContactPicker = () => typeof navigator !== 'undefined' && 'contacts' in navigator && 'select' in navigator.contacts;

const SOURCE_LABELS = { phone: 'Phone', google: 'Google', android: 'Picked on phone', file: 'Files' };

const ADD = '+add';

const dayMonth = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');

const shortDate = (iso) => (iso
  ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : '');

// Step 1 of 2: bring contacts into Waldo. Importing only saves them (names and
// email addresses); nobody is added or contacted. Step 2 is ContactPicker
// ("Add from contacts"), where you choose who to add.
export default function ContactImport({ open, onOpenChange, saved, onImported, onChooseContacts }) {
  const [isUploading, setIsUploading] = useState(false);
  // undefined: idle; ADD while adding an account, else the row ('' = no account) being refreshed/removed.
  const [googleBusy, setGoogleBusy] = useState(undefined);
  const [removingAccount, setRemovingAccount] = useState(undefined);
  const [isClearing, setIsClearing] = useState(false);
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const fileInputRef = useRef(null);

  const total = saved?.contacts.length || 0;
  // One entry per Google account imported from; account null = an import
  // made before Waldo recorded which account it came from.
  const googleAccounts = saved?.google_accounts || [];
  const phone = saved?.imports?.phone;
  const native = isNativeApp();
  // In the app the whole address book syncs, so Chrome's picker isn't needed;
  // Google blocks its sign-in inside apps, so that option is web-only.
  const showPicker = !native && hasContactPicker();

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

  // iOS/Android app: the whole address book, kept in sync (lib/deviceContacts.js).
  const handlePhoneSync = async () => {
    setIsPhoneLoading(true);
    try {
      const result = await syncPhoneContacts({ ask: true });
      if (result.denied) {
        toast.error('Waldo needs access to your contacts.', {
          description: 'Turn on Contacts for Waldo in your phone\'s Settings, then try again.',
        });
        return;
      }
      onImported(result.imported);
    } catch (err) {
      toast.error(err.message || "Couldn't read your contacts. Please try again.");
    } finally {
      setIsPhoneLoading(false);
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
  // Each Google account's contacts are kept separately, so importing another
  // account adds to the list; `account` preselects it in Google's chooser
  // for a refresh.
  const handleGoogleImport = async (account, busyKey = ADD) => {
    setGoogleBusy(busyKey);
    try {
      const { data } = await waldo.functions.invoke('googleContacts', { action: 'start', ...(account ? { account } : {}) });
      window.location.href = data.auth_url;
    } catch (err) {
      setGoogleBusy(undefined);
      toast.error(err.message || "Couldn't reach Google. Please try again.");
    }
  };

  const removeGoogleAccount = async (account) => {
    setRemovingAccount(account || '');
    try {
      await waldo.functions.invoke('googleContacts', { action: 'clear', google_account: account || '' });
      onImported(null);
      toast.success(account ? `Contacts from ${account} were removed from Waldo.` : 'Those Google contacts were removed from Waldo.');
    } catch (err) {
      toast.error(err.message || "Couldn't remove them. Please try again.");
    } finally {
      setRemovingAccount(undefined);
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
                className="w-full justify-start gap-3 h-auto min-h-14 py-2.5 whitespace-normal"
                onClick={handlePhonePicker}
                disabled={isPhoneLoading}
              >
                <div className="w-8 h-8 shrink-0 bg-green-50 rounded-full flex items-center justify-center border">
                  {isPhoneLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4 text-green-600" />}
                </div>
                <div className="text-left min-w-0">
                  <div className="font-medium">Choose from this phone</div>
                  <div className="text-xs text-gray-500">Pick people from your phone's contacts</div>
                </div>
              </Button>
            )}

            {native && (
              <Button
                className="w-full justify-start gap-3 h-auto min-h-14 py-2.5 whitespace-normal bg-brand hover:bg-brand-dark"
                onClick={handlePhoneSync}
                disabled={isPhoneLoading}
              >
                <div className="w-8 h-8 shrink-0 bg-white/20 rounded-full flex items-center justify-center">
                  {isPhoneLoading ? <Loader2 className="w-4 h-4 animate-spin" />
                    : phone ? <RefreshCw className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                </div>
                <div className="text-left min-w-0">
                  <div className="font-medium">{phone ? 'Refresh phone contacts' : 'Sync phone contacts'}</div>
                  <div className="text-xs opacity-80">
                    {phone ? `Synced ${shortDate(phone.imported_at)} · stays up to date` : 'Your address book, kept up to date'}
                  </div>
                </div>
              </Button>
            )}

            {!native && googleAccounts.length > 0 && (
              <div className="rounded-lg border divide-y">
                {googleAccounts.map((a) => {
                  const key = a.account || '';
                  return (
                    <div key={key} className="flex items-center gap-2 p-2.5 pl-3">
                      <div className="w-8 h-8 shrink-0 bg-surface rounded-full flex items-center justify-center border">
                        <Mail className="w-4 h-4 text-red-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm truncate">{a.account || 'Google'}</div>
                        <div className="text-xs text-gray-500 whitespace-nowrap">
                          {a.count} contact{a.count === 1 ? '' : 's'} · {dayMonth(a.imported_at)}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 h-8 w-8"
                        title="Get the latest contacts from this account"
                        aria-label={`Refresh ${a.account || 'Google'} contacts`}
                        onClick={() => handleGoogleImport(a.account, key)}
                        disabled={googleBusy !== undefined}
                      >
                        {googleBusy === key ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 h-8 w-8 text-gray-500 hover:text-red-600"
                        title="Remove this account's contacts from Waldo"
                        aria-label={`Remove ${a.account || 'Google'} contacts`}
                        onClick={() => removeGoogleAccount(a.account)}
                        disabled={removingAccount !== undefined}
                      >
                        {removingAccount === key ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {!native && (
            <Button
              variant="outline"
              className="w-full justify-start gap-3 h-auto min-h-14 py-2.5 whitespace-normal"
              onClick={() => handleGoogleImport()}
              disabled={googleBusy !== undefined}
            >
              <div className="w-8 h-8 shrink-0 bg-surface rounded-full flex items-center justify-center border">
                {googleBusy === ADD ? <Loader2 className="w-4 h-4 animate-spin" />
                  : googleAccounts.length ? <Plus className="w-4 h-4 text-red-500" />
                  : <Mail className="w-4 h-4 text-red-500" />}
              </div>
              <div className="text-left min-w-0">
                <div className="font-medium">{googleAccounts.length ? 'Add another Google account' : 'Import from Google Contacts'}</div>
                <div className="text-xs text-gray-500">
                  {googleAccounts.length ? 'Work and personal contacts add up' : "Your contacts and people you've emailed"}
                </div>
              </div>
            </Button>
            )}

            <Button
              variant="outline"
              className="w-full justify-start gap-3 h-auto min-h-14 py-2.5 whitespace-normal"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <div className="w-8 h-8 shrink-0 bg-gray-100 rounded-full flex items-center justify-center">
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-gray-600" />}
              </div>
              <div className="text-left min-w-0">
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
