import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardCopy, Copy, ExternalLink, Globe, Loader2, Mail, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { waldo } from '@/api/waldoClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { BILLING_ENABLED, PRO_PRICES } from '@/lib/billing';
import { cn } from '@/lib/utils';
import { apexFromRecords, detectDnsProvider, setupInstructions } from '@/lib/dnsProvider';
import { SITE_URL } from '@/lib/native';
import EmailLookEditor from './EmailLookEditor';

// Waldo Pro: your own domain (supabase/functions/customDomain). One hostname,
// e.g. updates.mayacohen.com, sends your emails and opens their links.

const call = async (action, body = {}) => {
  const { data } = await waldo.functions.invoke('customDomain', { action, ...body });
  return data;
};

const errorText = (err) => err?.response?.data?.error || err?.message || 'Something went wrong';

function StatusPill({ ok, okLabel, waitLabel, failed }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
      ok ? 'bg-emerald-50 text-emerald-700' : failed ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800',
    )}>
      {ok ? <Check className="w-3 h-3" /> : <span className={cn('w-1.5 h-1.5 rounded-full', failed ? 'bg-red-500' : 'bg-amber-500 animate-pulse')} />}
      {ok ? okLabel : waitLabel}
    </span>
  );
}

function CopyValue({ value, className }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={cn('group flex w-full items-start gap-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-left font-mono text-xs text-gray-800 hover:bg-gray-100', className)}
      title="Copy"
    >
      <span className="flex-1 break-all">{value}</span>
      {copied ? <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600 mt-px" /> : <Copy className="w-3.5 h-3.5 shrink-0 text-gray-400 group-hover:text-gray-700 mt-px" />}
    </button>
  );
}

/** Where to add the records, a link to that provider's DNS page, and copyable instructions. */
function DnsHelp({ status }) {
  const apex = apexFromRecords(status.records, status.domain);
  const [provider, setProvider] = useState(undefined);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    detectDnsProvider(apex).then((p) => { if (!cancelled) setProvider(p); });
    return () => { cancelled = true; };
  }, [apex]);

  const copy = async () => {
    const text = setupInstructions({ domain: status.domain, apex, records: status.records, provider, profileUrl: `${SITE_URL}/Profile` });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      toast.success('Copied. Paste it to whoever manages your domain, or to an AI assistant in your browser.');
    } catch {
      toast.error("Couldn't copy. Select the records below instead.");
    }
  };

  return (
    <div className="rounded-2xl bg-gray-50 p-4 space-y-3">
      <p className="text-sm text-gray-700 leading-relaxed">
        {provider?.name
          ? <>The DNS for <strong>{apex}</strong> is managed at <strong>{provider.name}</strong>. Add the records there.</>
          : provider === undefined
            ? <>Finding where the DNS for <strong>{apex}</strong> is managed…</>
            : <>Add the records where the DNS for <strong>{apex}</strong> is managed, usually where you bought the domain.</>}
      </p>
      {provider?.tips && <p className="text-xs text-gray-500 leading-relaxed">{provider.tips}</p>}
      <div className="flex flex-wrap gap-2">
        {provider?.url && (
          <a href={provider.url} target="_blank" rel="noopener noreferrer">
            <Button size="sm" className="bg-ink hover:bg-ink/85 text-paper">
              Open {provider.name} DNS <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </a>
        )}
        <Button size="sm" variant="outline" onClick={copy}>
          {copied ? <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> : <ClipboardCopy className="w-3.5 h-3.5 mr-1.5" />}
          Copy setup instructions
        </Button>
      </div>
      <p className="text-xs text-gray-500 leading-relaxed">
        Not sure how? Paste the instructions to whoever looks after your domain, or to an AI assistant that can use your
        browser (like Claude in Chrome) while you&rsquo;re signed in to {provider?.name || 'your DNS provider'}.
      </p>
    </div>
  );
}

const PURPOSE = { web: 'Links', email: 'Email', ownership: 'Ownership' };

function RecordRow({ record }) {
  const done = record.status === 'verified';
  return (
    <div className={cn('rounded-xl border p-3 space-y-2', done ? 'border-emerald-200 bg-emerald-50/40' : 'border-gray-200')}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-md bg-ink px-1.5 py-0.5 font-mono font-semibold text-paper">{record.type}</span>
          <span className="font-medium text-gray-700">{PURPOSE[record.purpose] || record.purpose}</span>
          {record.optional && <span className="text-gray-400">optional</span>}
        </div>
        {done
          ? <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><Check className="w-3.5 h-3.5" /> Found</span>
          : record.status === 'failed'
            ? <span className="text-xs font-medium text-red-700">Not found</span>
            : !record.optional && <span className="text-xs text-gray-400">Waiting</span>}
      </div>
      <div className="grid gap-1.5 sm:grid-cols-[5.5rem_1fr] sm:items-start">
        <span className="text-[11px] uppercase tracking-wide text-gray-400 sm:pt-1.5">Name</span>
        <CopyValue value={record.host} />
        <span className="text-[11px] uppercase tracking-wide text-gray-400 sm:pt-1.5">Value</span>
        <CopyValue value={record.value} />
        {record.priority != null && (
          <>
            <span className="text-[11px] uppercase tracking-wide text-gray-400 sm:pt-1.5">Priority</span>
            <CopyValue value={String(record.priority)} />
          </>
        )}
      </div>
      {record.note && <p className="text-xs text-gray-500 leading-relaxed">{record.note}</p>}
    </div>
  );
}

/** This month's update emails against the Pro volume (supabase/functions/_shared/emailQuota.ts). */
function UsageMeter({ usage }) {
  const { sent = 0, quota } = usage;
  const pct = quota ? Math.min(100, Math.round((sent / quota) * 100)) : 0;
  const resets = usage.resets_at ? new Date(usage.resets_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : null;
  return (
    <div className="rounded-2xl border border-gray-200 p-4 space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-ink">
          {sent.toLocaleString()}{quota ? ` of ${quota.toLocaleString()}` : ''} emails this month
        </span>
        <Link to="/pricing" className="text-xs font-medium text-brand hover:underline shrink-0">{quota ? 'Change volume' : 'See Pro volumes'}</Link>
      </div>
      {quota ? (
        <>
          <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
            <div className={cn('h-full rounded-full', pct >= 90 ? 'bg-red-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-gray-500">
            {pct >= 100
              ? `You've used this month's emails. New updates wait until you move up a volume${resets ? ` or it resets on ${resets}` : ''}.`
              : `Resets on ${resets}.`}
          </p>
        </>
      ) : (
        <p className="text-xs text-gray-500">No monthly limit during the beta.</p>
      )}
    </div>
  );
}

export default function CustomDomainCard() {
  const queryClient = useQueryClient();
  const [domainInput, setDomainInput] = useState('');
  const [fromInput, setFromInput] = useState('hello');
  const [editingFrom, setEditingFrom] = useState(false);

  const { data: status, isLoading } = useQuery({
    queryKey: ['customDomain'],
    // While DNS is being set up, re-check it live with Resend and Vercel ('check');
    // otherwise just read what's saved ('status').
    queryFn: () => {
      const prev = queryClient.getQueryData(['customDomain']);
      return call(prev?.domain && !prev.live ? 'check' : 'status');
    },
    refetchInterval: (query) => {
      const s = query.state.data;
      return s?.domain && !s.live ? 45_000 : false;
    },
  });

  useEffect(() => {
    if (status?.from_local) setFromInput(status.from_local);
  }, [status?.from_local]);

  const setStatus = (data) => queryClient.setQueryData(['customDomain'], data);

  const connect = useMutation({
    mutationFn: () => call('connect', { domain: domainInput, fromLocal: fromInput }),
    onSuccess: (data) => {
      setStatus(data);
      toast.success(`Now add the records below at your DNS provider.`);
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const check = useMutation({
    mutationFn: () => call('check'),
    onSuccess: (data) => {
      setStatus(data);
      if (data.live) toast.success(`${data.domain} is live!`);
      else toast.message('Not everything is there yet. DNS changes can take up to an hour, sometimes longer.');
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const saveFrom = useMutation({
    mutationFn: () => call('from', { fromLocal: fromInput }),
    onSuccess: (data) => {
      setStatus(data);
      setEditingFrom(false);
      toast.success(`Emails now come from ${data.from_address}`);
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const remove = useMutation({
    mutationFn: () => call('remove'),
    onSuccess: (data) => {
      setStatus(data);
      setDomainInput('');
      toast.success('Disconnected. Your emails come from Waldo again.');
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const previewDomain = (domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')) || 'updates.yourname.com';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Your own domain
          <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">Pro</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : !status?.allowed && !status?.domain ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600 leading-relaxed">
              Send your updates from <strong>you@updates.yourname.com</strong> instead of Waldo, with links that open on your
              own domain. People are more likely to open, reply and answer when it comes from you.
            </p>
            <Link to="/pricing" className="inline-flex">
              <Button className="bg-brand hover:bg-brand-dark">Get Waldo Pro, ${PRO_PRICES.year} / year</Button>
            </Link>
          </div>
        ) : !status?.domain ? (
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); if (domainInput.trim()) connect.mutate(); }}
          >
            <p className="text-sm text-gray-600 leading-relaxed">
              Your updates, invites and &ldquo;Where are you?&rdquo; requests will come from your own address, and their links
              will open on your domain. Every email still says &ldquo;Powered by Waldo&rdquo; at the bottom.
              {!BILLING_ENABLED && ' Free during the beta.'}
            </p>
            {status?.configured === false && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Custom domains aren&rsquo;t switched on for Waldo yet. Check back soon.
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="cd-domain">Domain</Label>
              <Input
                id="cd-domain"
                placeholder="updates.yourname.com"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <p className="text-xs text-gray-500">
                Use a subdomain of a domain you own (updates., news., hello.), so your normal email and website keep working.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cd-from">Send from</Label>
              <div className="flex items-center gap-2">
                <Input id="cd-from" className="max-w-[10rem]" value={fromInput} onChange={(e) => setFromInput(e.target.value)} autoCapitalize="none" spellCheck={false} />
                <span className="text-sm text-gray-500 truncate">@{previewDomain}</span>
              </div>
              <p className="text-xs text-gray-500">Replies still go to your own inbox.</p>
            </div>
            <Button type="submit" disabled={!domainInput.trim() || connect.isPending || status?.configured === false} className="bg-brand hover:bg-brand-dark">
              {connect.isPending ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Setting up…</> : 'Connect domain'}
            </Button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <a href={`https://${status.domain}/`} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink break-all hover:underline">
                  {status.domain}
                </a>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <StatusPill ok={status.email_status === 'verified'} failed={status.email_status === 'failed'} okLabel="Email ready" waitLabel={status.email_status === 'failed' ? 'Email records not found' : 'Email: waiting for DNS'} />
                  <StatusPill ok={status.web_status === 'verified'} okLabel="Links live" waitLabel="Links: waiting for DNS" />
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => check.mutate()} disabled={check.isPending}>
                {check.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Check now</>}
              </Button>
            </div>

            {status.usage && <UsageMeter usage={status.usage} />}

            {!status.allowed && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
                Your domain is paused because you&rsquo;re no longer on Waldo Pro, so your emails come from Waldo.{' '}
                <Link to="/pricing" className="font-medium underline">Upgrade to Pro</Link> to switch it back on.
              </p>
            )}

            <div className="rounded-2xl border border-gray-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-ink"><Mail className="w-4 h-4 text-gray-400" /> Emails come from</div>
              {editingFrom ? (
                <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); saveFrom.mutate(); }}>
                  <Input className="max-w-[10rem]" value={fromInput} onChange={(e) => setFromInput(e.target.value)} autoCapitalize="none" spellCheck={false} />
                  <span className="text-sm text-gray-500 break-all">@{status.domain}</span>
                  <Button type="submit" size="sm" disabled={saveFrom.isPending}>{saveFrom.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => { setEditingFrom(false); setFromInput(status.from_local); }}>Cancel</Button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-gray-700 break-all">
                    {status.email_status === 'verified' && status.allowed ? status.from_address : `${status.from_address} (once email is ready)`}
                  </span>
                  <button type="button" onClick={() => setEditingFrom(true)} className="text-xs font-medium text-brand hover:underline">Change</button>
                </div>
              )}
              <div className="flex items-center gap-2 pt-1 text-sm font-medium text-ink"><Globe className="w-4 h-4 text-gray-400" /> Links open on</div>
              <p className="text-sm text-gray-700">
                {status.web_status === 'verified' && status.allowed ? `https://${status.domain}` : 'waldo.community, until your domain is live'}
              </p>
            </div>

            {status.allowed && <EmailLookEditor status={status} onSaved={setStatus} />}

            {!status.live && (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-ink">Add these records at your DNS provider</p>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                    Where you bought the domain (GoDaddy, Namecheap, Cloudflare, Squarespace…), open its DNS settings and add each
                    record. Use the name exactly as shown; if your provider asks for the full name, add your domain after it.
                    On Cloudflare, set the CNAME to &ldquo;DNS only&rdquo; (grey cloud). It can take up to an hour to show up here;
                    we keep checking and email you when it&rsquo;s live.
                  </p>
                </div>
                <DnsHelp status={status} />
                <div className="space-y-2.5">
                  {(status.records || []).map((r, i) => <RecordRow key={`${r.purpose}-${r.type}-${r.host}-${i}`} record={r} />)}
                </div>
              </div>
            )}

            {status.live && (
              <details className="rounded-xl border border-gray-200 px-3 py-2">
                <summary className="cursor-pointer text-sm text-gray-600">DNS records</summary>
                <div className="mt-3 space-y-2.5">
                  {(status.records || []).map((r, i) => <RecordRow key={`${r.purpose}-${r.type}-${r.host}-${i}`} record={r} />)}
                </div>
              </details>
            )}

            {status.last_error && (
              <p className="text-xs text-gray-500">Last check: {status.last_error}</p>
            )}

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className="text-xs text-gray-500 hover:text-red-600 underline">Disconnect {status.domain}</button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Disconnect {status.domain}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your emails go back to coming from Waldo, and links in emails you already sent that point to {status.domain} will
                    stop working. You can remove the DNS records afterwards.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()} className="bg-red-600 hover:bg-red-700">Disconnect</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
