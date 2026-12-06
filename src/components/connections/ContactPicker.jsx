import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/waldoClient';
import { Loader2, Check } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

// Step 2 of 2: choose who to add from your imported contacts. Only the people
// you tick are added (and invited); the rest stay imported for next time.
export default function ContactPicker({ open, onOpenChange, contacts, existingEmails, onAdd, isAdding, justImported }) {
  const [selected, setSelected] = useState(new Set());
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) { setSelected(new Set()); setQuery(''); }
  }, [open]);

  // Addresses Waldo can't email (they bounced or reported spam before): shown,
  // but not selectable, so no invite is wasted on them.
  const { data: unreachable } = useQuery({
    queryKey: ['unreachableEmails', contacts.length],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('waldo_unreachable_emails', { emails: contacts.map((c) => c.email) });
      if (error) throw error;
      return new Set(data || []);
    },
    enabled: open && contacts.length > 0,
    staleTime: 5 * 60_000,
  });
  const isUnreachable = (email) => !!unreachable?.has(email.trim().toLowerCase());
  const isAdded = (email) => !!existingEmails?.has(email.trim().toLowerCase());
  const q = query.trim().toLowerCase();
  const filtered = contacts.filter(c => !q || c.email.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  const selectable = filtered.filter(c => !isAdded(c.email) && !isUnreachable(c.email));
  const allSelected = selectable.length > 0 && selectable.every(c => selected.has(c.email));
  const addedCount = contacts.filter(c => isAdded(c.email)).length;
  const notAdded = contacts.length - addedCount;

  const toggle = (email) => {
    if (isAdded(email) || isUnreachable(email)) return;
    const next = new Set(selected);
    if (next.has(email)) next.delete(email); else next.add(email);
    setSelected(next);
  };

  const toggleAll = () => {
    const next = new Set(selected);
    if (allSelected) selectable.forEach(c => next.delete(c.email));
    else selectable.forEach(c => next.add(c.email));
    setSelected(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85dvh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Add from your contacts</DialogTitle>
          <DialogDescription>
            Tick the people you want to share with. They're added to your connections and get an invite. Everyone else stays in your imported contacts for later.
          </DialogDescription>
        </DialogHeader>

        {justImported > 0 && (
          <div className="flex items-start gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-800">
            <Check className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Imported {justImported} contact{justImported === 1 ? '' : 's'}. Nobody has been added yet.</span>
          </div>
        )}

        <div className="space-y-3 flex-1 overflow-hidden flex flex-col min-h-0">
          <Input
            placeholder={`Search ${contacts.length} contacts…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <div className="flex items-center justify-between text-sm">
            <button onClick={toggleAll} disabled={!selectable.length} className="text-brand hover:underline disabled:opacity-40 disabled:no-underline">
              {allSelected ? 'Deselect all' : q ? 'Select all matches' : 'Select all'}
            </button>
            <span className="text-gray-500">
              {addedCount > 0 ? `${addedCount} already added · ${notAdded} not yet` : `${contacts.length} contacts`}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
            {filtered.map((contact) => {
              const added = isAdded(contact.email);
              const blocked = !added && isUnreachable(contact.email);
              return (
                <div
                  key={contact.email}
                  onClick={() => toggle(contact.email)}
                  className={added || blocked ? "flex items-center gap-3 p-3 rounded-lg opacity-60" : "flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer"}
                >
                  <Checkbox
                    checked={added || selected.has(contact.email)}
                    disabled={added || blocked}
                    onCheckedChange={() => toggle(contact.email)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{contact.name}</div>
                    <div className="text-xs text-gray-500 truncate">{contact.email}</div>
                  </div>
                  {added && <span className="text-xs text-gray-500 shrink-0">Added</span>}
                  {blocked && <span className="text-xs text-amber-700 shrink-0">Bounced before</span>}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-6">No contacts match “{query}”.</p>
            )}
          </div>
        </div>

        <div className="flex gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Not now
          </Button>
          <Button
            onClick={() => onAdd(contacts.filter(c => selected.has(c.email)))}
            disabled={selected.size === 0 || isAdding}
            className="flex-1 bg-brand hover:bg-brand-dark"
          >
            {isAdding && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {selected.size === 0 ? 'Add people' : `Add ${selected.size} ${selected.size === 1 ? 'person' : 'people'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
