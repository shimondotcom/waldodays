import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { Bot, Check, Copy, Loader2, Plus, Sparkles } from 'lucide-react';
import { waldo } from '@/api/waldoClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

// The connector URL always uses the production domain: Vercel forwards
// /mcp/<key> to the MCP server (supabase/functions/mcp).
const MCP_BASE = 'https://waldo.community/mcp/';

const SETUP = {
  Claude: [
    'Open Claude (claude.ai or the app) → Settings → Connectors.',
    'Choose "Add custom connector", name it Waldo and paste the URL.',
    'In a chat, turn Waldo on from the tools menu if it isn\'t already.',
  ],
  ChatGPT: [
    'Open ChatGPT → Settings → Apps & Connectors → Advanced, and turn on Developer mode.',
    'Back in Apps & Connectors, choose Create, name it Waldo and paste the URL.',
    'Set authentication to "No authentication" (the key is in the URL).',
  ],
  'Claude Code': [
    'Run this in your terminal:',
  ],
  // Instinct and anything else that supports remote MCP servers.
  'Instinct & others': [
    'In the app\'s settings, find where to add an MCP server or connector (it may be called "remote", "custom" or "Streamable HTTP").',
    'Paste the URL and choose no authentication.',
    'If the app asks for a token instead, use the server URL https://waldo.community/mcp and paste the part starting with waldo_ as a Bearer token.',
  ],
};
const TAB_FOR = { Claude: 'Claude', ChatGPT: 'ChatGPT', 'Claude Code': 'Claude Code' };

const api = (action, body = {}) => waldo.functions.invoke('agentKeys', { action, ...body }).then((r) => r.data);

export default function AIAssistantsSection() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('Claude');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null); // { name, url }
  const [copied, setCopied] = useState(false);
  const [app, setApp] = useState('Claude');
  const [toRevoke, setToRevoke] = useState(null);

  const { data, isLoading } = useQuery({ queryKey: ['agentKeys'], queryFn: () => api('list') });
  const keys = data?.keys || [];

  const createMutation = useMutation({
    mutationFn: () => api('create', { name }),
    onSuccess: (res) => {
      setCreated({ name: res.key.name, url: MCP_BASE + res.secret });
      setApp(TAB_FOR[res.key.name] || 'Instinct & others');
      setCreating(false);
      setCopied(false);
      queryClient.invalidateQueries({ queryKey: ['agentKeys'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id) => api('revoke', { id }),
    onSuccess: () => {
      setToRevoke(null);
      queryClient.invalidateQueries({ queryKey: ['agentKeys'] });
    },
  });

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the URL is selectable in the box.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-brand" /> AI assistants
        </CardTitle>
        <p className="text-sm text-gray-600 leading-relaxed">
          Let Claude, ChatGPT, Instinct and other assistants know where you are. They can read your current city,
          upcoming trips, which friends are in a city, and your days per country. They can't change anything.
          Private trips are never shown; they only count toward day totals.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {created && (
          <div className="rounded-2xl border border-brand/30 bg-brand/[0.04] p-4 space-y-4">
            <div>
              <p className="text-sm font-semibold text-ink">Your connector URL for {created.name}</p>
              <p className="text-xs text-gray-600 mt-1">
                Copy it now: you won't be able to see it again. Anyone with this link can read your Waldo
                locations, so only paste it into your own assistant.
              </p>
            </div>
            <div className="flex gap-2">
              <Input readOnly value={created.url} onFocus={(e) => e.target.select()} className="font-mono text-xs h-10" aria-label="Connector URL" />
              <Button type="button" onClick={() => copy(created.url)} className="h-10 shrink-0 bg-ink text-paper hover:bg-ink/85">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span className="ml-1.5">{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>

            <div>
              <div className="inline-flex flex-wrap p-1 rounded-2xl bg-gray-100 border border-gray-200/70 text-xs">
                {Object.keys(SETUP).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setApp(k)}
                    className={cn('px-3 py-1.5 rounded-full font-medium', app === k ? 'bg-surface shadow-sm text-ink' : 'text-gray-500')}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <ol className="mt-3 space-y-1.5 text-sm text-gray-700 list-decimal pl-5">
                {SETUP[app].map((step) => <li key={step}>{step}</li>)}
              </ol>
              {app === 'Claude Code' && (
                <pre className="mt-2 rounded-xl bg-stone-900 text-stone-100 text-xs p-3 overflow-x-auto">
                  claude mcp add --transport http waldo {created.url}
                </pre>
              )}
              <p className="mt-3 text-xs text-gray-500">
                Then try asking: “Where am I right now?” or “Who do I know in London?”
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setCreated(null)}>Done</Button>
          </div>
        )}

        {isLoading ? (
          <div className="text-sm text-gray-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
        ) : keys.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {keys.map((k) => (
              <li key={k.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-gray-600" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink truncate">{k.name}</p>
                  <p className="text-xs text-gray-500 truncate">
                    <span className="hidden sm:inline font-mono">{k.key_prefix}… · </span>
                    {k.last_used_date
                      ? `used ${formatDistanceToNow(parseISO(k.last_used_date), { addSuffix: true })}`
                      : 'not used yet'}
                  </p>
                </div>
                <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => setToRevoke(k)}>
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        )}

        {creating ? (
          <form
            className="flex flex-col sm:flex-row gap-2 sm:items-end"
            onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="assistant-name">Which assistant?</Label>
              <Input id="assistant-name" list="assistant-names" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-10" />
              <datalist id="assistant-names">
                <option value="Claude" />
                <option value="ChatGPT" />
                <option value="Claude Code" />
                <option value="Instinct" />
                <option value="Cursor" />
              </datalist>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={createMutation.isPending} className="h-10 bg-brand hover:bg-brand-dark text-white">
                {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Create URL
              </Button>
              <Button type="button" variant="ghost" className="h-10" onClick={() => setCreating(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <Button type="button" variant="outline" onClick={() => { setCreating(true); setCreated(null); }}>
            <Plus className="w-4 h-4 mr-1.5" /> Connect an assistant
          </Button>
        )}
        {createMutation.error && <p className="text-sm text-red-600" role="alert">{createMutation.error.message}</p>}
      </CardContent>

      <AlertDialog open={!!toRevoke} onOpenChange={(open) => !open && setToRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect {toRevoke?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its connector URL stops working right away. You can create a new one any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => revokeMutation.mutate(toRevoke.id)} className="bg-red-600 hover:bg-red-700">
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
