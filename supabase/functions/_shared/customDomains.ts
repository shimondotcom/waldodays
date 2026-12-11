// Waldo Pro: your own domain (public.custom_domains, 20261211000001_custom_domains.sql).
//
// One hostname, e.g. updates.mayacohen.com, is set up in two places:
//   * Resend, so email can go out from hello@updates.mayacohen.com. Resend's records
//     live on names under it (send.updates, resend._domainkey.updates), so they
//     never touch the person's normal email on mayacohen.com.
//   * Vercel, as a domain of the Waldo project, so https://updates.mayacohen.com
//     serves the app. A CNAME on the hostname itself; the app sees the host and
//     shows the owner's page (src/lib/customDomain.js).
// The person adds every record once, from one list (customDomain 'status').
// checkCustomDomains re-checks pending domains every 10 minutes.
//
// Secrets: RESEND_DOMAINS_API_KEY (a full-access Resend key: managing domains
// needs more than the sending-only RESEND_API_KEY; falls back to it), VERCEL_TOKEN, VERCEL_PROJECT_ID,
// optional VERCEL_TEAM_ID and RESEND_DOMAIN_REGION (default us-east-1).
import { getServiceClient } from './compat.ts';
import { SITE_URL } from './email.js';
import { canUse } from './plans.js';
import { normalizeStyle } from './brandStyle.js';
import { styleFromSite } from './siteStyle.ts';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export type DnsRecord = {
  purpose: 'email' | 'web' | 'ownership';
  type: string;
  host: string; // relative to the apex, as most DNS providers want it ("send.updates")
  fqdn: string; // the full name ("send.updates.mayacohen.com")
  value: string;
  priority?: number;
  status: 'verified' | 'pending' | 'failed' | 'optional';
  optional?: boolean;
  note?: string;
};

const SITE_HOST = new URL(SITE_URL).hostname.replace(/^www\./, '');
const RESERVED_SUFFIXES = [SITE_HOST, 'waldo.community', 'vercel.app', 'vercel.com', 'resend.dev', 'resend.com', 'supabase.co', 'localhost'];
const HOSTNAME = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const FROM_LOCAL = /^[a-z0-9][a-z0-9._-]{0,63}$/;

export class DomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** "https://Updates.Maya.com/" -> "updates.mayacohen.com". Throws DomainError when it can't be used. */
export function normalizeDomain(input: unknown): string {
  let host = String(input ?? '').trim().toLowerCase();
  host = host.replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
  if (!host) throw new DomainError('Enter a domain, like updates.yourname.com.');
  if (!HOSTNAME.test(host)) throw new DomainError(`"${host}" isn't a domain name. Try something like updates.yourname.com.`);
  if (RESERVED_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`))) {
    throw new DomainError("That domain can't be used. Use one you own, like updates.yourname.com.");
  }
  if (host.split('.').length < 3) {
    throw new DomainError(`Use a subdomain, like updates.${host}, so your normal email and website on ${host} keep working.`);
  }
  return host;
}

/** The part before the @ of the From address ("hello"). */
export function normalizeFromLocal(input: unknown): string {
  const local = String(input ?? '').trim().toLowerCase() || 'hello';
  if (!FROM_LOCAL.test(local)) throw new DomainError('The address can use letters, numbers, dots, dashes and underscores.');
  return local;
}

// ---------------------------------------------------------------------------
// Resend
// ---------------------------------------------------------------------------

async function resend(method: string, path: string, body?: Row): Promise<Row> {
  const key = Deno.env.get('RESEND_DOMAINS_API_KEY') || Deno.env.get('RESEND_API_KEY');
  if (!key) throw new DomainError('Custom domains are not set up yet (RESEND_DOMAINS_API_KEY is missing).', 503);
  const res = await fetch(`https://api.resend.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Row = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
  if (!res.ok) {
    const message = String(json?.message || `Resend ${method} ${path} failed (${res.status})`);
    if (res.status === 401 || res.status === 403 || /restricted/i.test(message)) {
      // A key problem on our side, not the member's: never surface it as a 401
      // (the app would read that as "signed out").
      console.error('[customDomains] Resend key cannot manage domains:', message);
      throw new DomainError("Custom domains aren't fully set up on Waldo's side yet. We've been notified; try again shortly.", 503);
    }
    throw new DomainError(message, res.status);
  }
  return json;
}

async function findResendDomain(name: string): Promise<Row | null> {
  let after: string | undefined;
  for (let page = 0; page < 20; page++) {
    const list = await resend('GET', `/domains?limit=100${after ? `&after=${after}` : ''}`);
    const rows: Row[] = list.data ?? [];
    const hit = rows.find((d) => String(d.name).toLowerCase() === name);
    if (hit) return hit;
    if (!list.has_more || !rows.length) return null;
    after = rows[rows.length - 1].id;
  }
  return null;
}

/**
 * Open tracking is what makes "seen" work in the delivery report: without it
 * Resend adds no pixel and never sends email.opened. Domains adopted from our
 * account, or created without the option, can have it off, so this is checked
 * on setup and again on every checkDomain (daily for live domains), which
 * also turns it back on if someone switches it off in Resend.
 */
async function ensureOpenTracking(domain: Row): Promise<Row> {
  if (domain?.open_tracking === true || !domain?.id) return domain;
  try {
    await resend('PATCH', `/domains/${domain.id}`, { open_tracking: true });
    // Resend has answered 200 and left tracking off, so read it back.
    const after = await resend('GET', `/domains/${domain.id}`);
    if (after?.open_tracking !== true) {
      console.error(`[customDomains] open tracking is still off for ${domain.name} after turning it on; "seen" will not work until it is on in Resend.`);
    }
    return after;
  } catch (e) {
    console.error(`[customDomains] could not turn on open tracking for ${domain.name}:`, (e as Error).message);
    return domain;
  }
}

/** Creates the domain in Resend, or adopts it when our account already has it. */
async function ensureResendDomain(name: string): Promise<{ domain: Row; created: boolean }> {
  try {
    const domain = await resend('POST', '/domains', {
      name,
      region: Deno.env.get('RESEND_DOMAIN_REGION') || 'us-east-1',
      open_tracking: true, // "seen" in the delivery report, as on waldo.community
      click_tracking: false,
    });
    return { domain: await ensureOpenTracking(domain), created: true };
  } catch (e) {
    const existing = await findResendDomain(name).catch(() => null);
    if (existing) return { domain: await ensureOpenTracking(await resend('GET', `/domains/${existing.id}`)), created: false };
    // A validation error may be the tracking options: try once with just the name.
    if ((e as DomainError).status === 422 || (e as DomainError).status === 400) {
      const domain = await resend('POST', '/domains', { name, region: Deno.env.get('RESEND_DOMAIN_REGION') || 'us-east-1' });
      return { domain: await ensureOpenTracking({ ...domain, open_tracking: false }), created: true };
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Vercel
// ---------------------------------------------------------------------------

function vercelConfigured(): boolean {
  return !!(Deno.env.get('VERCEL_TOKEN') && Deno.env.get('VERCEL_PROJECT_ID'));
}

async function vercel(method: string, path: string, body?: Row): Promise<Row> {
  const token = Deno.env.get('VERCEL_TOKEN');
  if (!token || !Deno.env.get('VERCEL_PROJECT_ID')) {
    throw new DomainError('Custom domains are not set up yet (VERCEL_TOKEN / VERCEL_PROJECT_ID is missing).', 503);
  }
  const team = Deno.env.get('VERCEL_TEAM_ID');
  const url = new URL(`https://api.vercel.com${path}`);
  if (team) url.searchParams.set('teamId', team);
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Row = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
  if (!res.ok) {
    const err = new DomainError(json?.error?.message || `Vercel ${method} ${url.pathname} failed (${res.status})`, res.status);
    (err as Row).code = json?.error?.code;
    throw err;
  }
  return json;
}

const projectPath = () => `/projects/${encodeURIComponent(Deno.env.get('VERCEL_PROJECT_ID')!)}`;

async function ensureVercelDomain(name: string): Promise<Row> {
  try {
    return await vercel('POST', `/v10${projectPath()}/domains`, { name });
  } catch (e) {
    // Already on the project (a retry, or set up before): read it instead.
    try {
      return await vercel('GET', `/v9${projectPath()}/domains/${encodeURIComponent(name)}`);
    } catch {
      const code = (e as Row).code;
      if (code === 'domain_already_in_use' || /already in use|another project|another team/i.test((e as Error).message)) {
        throw new DomainError(`${name} is already connected to another website on Vercel. Remove it there first, or pick another subdomain.`, 409);
      }
      throw e;
    }
  }
}

async function vercelStatus(name: string): Promise<{ project: Row | null; config: Row | null }> {
  if (!vercelConfigured()) return { project: null, config: null };
  let project: Row | null = null;
  try {
    project = await vercel('GET', `/v9${projectPath()}/domains/${encodeURIComponent(name)}`);
    if (project && !project.verified) {
      project = await vercel('POST', `/v9${projectPath()}/domains/${encodeURIComponent(name)}/verify`).catch(() => project);
    }
  } catch (e) {
    if ((e as DomainError).status === 404) project = await ensureVercelDomain(name).catch(() => null);
    else throw e;
  }
  const projectId = Deno.env.get('VERCEL_PROJECT_ID')!;
  const config = await vercel('GET', `/v6/domains/${encodeURIComponent(name)}/config?projectIdOrName=${encodeURIComponent(projectId)}`).catch(() => null);
  return { project, config };
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

/** The apex (registrable) domain: Vercel's apexName when we have it, else the last two labels. */
function apexOf(domain: string, vercelProject?: Row | null): string {
  const apex = String(vercelProject?.apexName || '').toLowerCase();
  if (apex && (domain === apex || domain.endsWith(`.${apex}`))) return apex;
  return domain.split('.').slice(-2).join('.');
}

function relative(fqdn: string, apex: string): string {
  const name = fqdn.toLowerCase().replace(/\.$/, '');
  if (name === apex) return '@';
  return name.endsWith(`.${apex}`) ? name.slice(0, -(apex.length + 1)) : name;
}

function fullName(name: string, apex: string): string {
  const n = String(name || '').toLowerCase().replace(/\.$/, '');
  if (!n || n === '@') return apex;
  return n === apex || n.endsWith(`.${apex}`) ? n : `${n}.${apex}`;
}

function emailRecords(resendDomain: Row | null, apex: string): DnsRecord[] {
  const records: Row[] = resendDomain?.records ?? [];
  const out: DnsRecord[] = records
    // Receiving isn't used; only what sending needs.
    .filter((r) => !/receiv/i.test(String(r.record || '')))
    .map((r) => {
      const fqdn = fullName(r.name, apex);
      return {
        purpose: 'email' as const,
        type: String(r.type || '').toUpperCase(),
        host: relative(fqdn, apex),
        fqdn,
        value: String(r.value || ''),
        ...(r.priority != null ? { priority: Number(r.priority) } : {}),
        status: r.status === 'verified' ? 'verified' : r.status === 'failed' ? 'failed' : 'pending',
        note: r.record === 'DKIM' ? 'Proves the email is really from you' : r.record === 'SPF' ? 'Lets Waldo send for this domain' : undefined,
      };
    });
  const domain = String(resendDomain?.name || '');
  const hasDmarc = out.some((r) => r.fqdn.startsWith('_dmarc.'));
  if (domain && !hasDmarc) {
    const fqdn = `_dmarc.${domain}`;
    out.push({
      purpose: 'email',
      type: 'TXT',
      host: relative(fqdn, apex),
      fqdn,
      value: 'v=DMARC1; p=none;',
      status: 'optional',
      optional: true,
      note: `Recommended: helps Gmail and Yahoo trust your email. Skip it if ${apex} already has a DMARC record.`,
    });
  }
  return out;
}

function webRecords(domain: string, project: Row | null, config: Row | null, apex: string): DnsRecord[] {
  const out: DnsRecord[] = [];
  const cname = [...(config?.recommendedCNAME ?? [])].sort((a: Row, b: Row) => (a.rank ?? 0) - (b.rank ?? 0))[0]?.value
    || 'cname.vercel-dns.com';
  const live = !!project?.verified && config != null && config.misconfigured === false;
  out.push({
    purpose: 'web',
    type: 'CNAME',
    host: relative(domain, apex),
    fqdn: domain,
    value: String(cname).replace(/\.$/, ''),
    status: live ? 'verified' : 'pending',
    note: 'Opens your page and links on this domain',
  });
  for (const v of project?.verification ?? []) {
    const fqdn = String(v.domain || '').toLowerCase();
    out.push({
      purpose: 'ownership',
      type: String(v.type || 'TXT').toUpperCase(),
      host: relative(fqdn, apex),
      fqdn,
      value: String(v.value || ''),
      status: project?.verified ? 'verified' : 'pending',
      note: 'Proves you own the domain (it is used on another Vercel account)',
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

const db = () => getServiceClient();
const STALE_CLAIM_DAYS = 3;

export async function getDomainRow(userId: string): Promise<Row | null> {
  const { data, error } = await db().from('custom_domains').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** Takes the domain out of Vercel and (if we created it) Resend, then deletes the row. */
export async function removeDomain(row: Row): Promise<void> {
  if (vercelConfigured()) {
    await vercel('DELETE', `/v9${projectPath()}/domains/${encodeURIComponent(row.domain)}`).catch((e) => {
      if ((e as DomainError).status !== 404) console.error('[customDomains] vercel remove:', (e as Error).message);
    });
  }
  if (row.resend_domain_id && row.resend_created) {
    await resend('DELETE', `/domains/${row.resend_domain_id}`).catch((e) => {
      if ((e as DomainError).status !== 404) console.error('[customDomains] resend remove:', (e as Error).message);
    });
  }
  const { error } = await db().from('custom_domains').delete().eq('id', row.id);
  if (error) throw new Error(error.message);
}

/** Connects `domain` for the user (replacing any other domain they had) and returns the saved row. */
export async function setupDomain(user: Row, rawDomain: unknown, rawFromLocal: unknown): Promise<Row> {
  const domain = normalizeDomain(rawDomain);
  const fromLocal = normalizeFromLocal(rawFromLocal);
  if (!vercelConfigured()) throw new DomainError('Custom domains are not set up yet (VERCEL_TOKEN / VERCEL_PROJECT_ID is missing).', 503);

  // Someone else's claim: theirs if live or recent; an abandoned one is released.
  const { data: claim } = await db().from('custom_domains').select('*').eq('domain', domain).maybeSingle();
  if (claim && claim.user_id !== user.id) {
    const ageDays = (Date.now() - new Date(claim.created_date).getTime()) / 86_400_000;
    if (claim.email_status === 'verified' || claim.web_status === 'verified' || ageDays < STALE_CLAIM_DAYS) {
      throw new DomainError(`${domain} is already connected to another Waldo account.`, 409);
    }
    await removeDomain(claim);
  }

  const current = await getDomainRow(user.id);
  if (current && current.domain === domain) {
    if (current.from_local !== fromLocal) {
      await db().from('custom_domains').update({ from_local: fromLocal, updated_date: new Date().toISOString() }).eq('id', current.id);
    }
    return await checkDomain({ ...current, from_local: fromLocal });
  }
  if (current) await removeDomain(current);

  const project = await ensureVercelDomain(domain);
  if (project?.apexName && String(project.apexName).toLowerCase() === domain) {
    await vercel('DELETE', `/v9${projectPath()}/domains/${encodeURIComponent(domain)}`).catch(() => {});
    throw new DomainError(`Use a subdomain, like updates.${domain}, so your normal email and website keep working.`);
  }
  let resendDomain: Row;
  let created: boolean;
  try {
    ({ domain: resendDomain, created } = await ensureResendDomain(domain));
  } catch (e) {
    await vercel('DELETE', `/v9${projectPath()}/domains/${encodeURIComponent(domain)}`).catch(() => {});
    throw e;
  }

  const apex = apexOf(domain, project);
  const { data, error } = await db().from('custom_domains').insert({
    user_id: user.id,
    domain,
    from_local: fromLocal,
    resend_domain_id: resendDomain.id,
    resend_created: created,
    email_status: resendDomain.status === 'verified' ? 'verified' : 'pending',
    email_records: emailRecords(resendDomain, apex),
    web_records: webRecords(domain, project, null, apex),
    email_verified_at: resendDomain.status === 'verified' ? new Date().toISOString() : null,
  }).select('*').single();
  if (error) {
    if (created) await resend('DELETE', `/domains/${resendDomain.id}`).catch(() => {});
    await vercel('DELETE', `/v9${projectPath()}/domains/${encodeURIComponent(domain)}`).catch(() => {});
    throw new DomainError(error.code === '23505' ? `${domain} is already connected to another Waldo account.` : error.message, error.code === '23505' ? 409 : 500);
  }
  // Ask Resend to look for the records straight away (they may already be there).
  await resend('POST', `/domains/${resendDomain.id}/verify`).catch(() => {});
  return data;
}

/** Re-checks both halves against Resend and Vercel, saves and returns the row. */
export async function checkDomain(row: Row): Promise<Row> {
  const now = new Date().toISOString();
  const update: Row = { last_checked_at: now, updated_date: now, last_error: null };
  try {
    let resendDomain: Row | null = null;
    if (row.resend_domain_id) {
      if (row.email_status !== 'verified') await resend('POST', `/domains/${row.resend_domain_id}/verify`).catch(() => {});
      resendDomain = await ensureOpenTracking(await resend('GET', `/domains/${row.resend_domain_id}`));
    } else {
      const ensured = await ensureResendDomain(row.domain);
      resendDomain = ensured.domain;
      update.resend_domain_id = ensured.domain.id;
      update.resend_created = ensured.created;
    }
    const { project, config } = await vercelStatus(row.domain);
    const apex = apexOf(row.domain, project);

    const emailStatus = resendDomain?.status === 'verified' ? 'verified' : resendDomain?.status === 'failed' ? 'failed' : 'pending';
    update.email_status = emailStatus;
    update.email_records = emailRecords(resendDomain, apex);
    if (emailStatus === 'verified' && !row.email_verified_at) update.email_verified_at = now;

    const web = webRecords(row.domain, project, config, apex);
    const webLive = web[0]?.status === 'verified';
    update.web_status = webLive ? 'verified' : 'pending';
    update.web_records = web;
    if (webLive && !row.web_verified_at) update.web_verified_at = now;
  } catch (e) {
    update.last_error = (e as Error).message.slice(0, 500);
    console.error(`[customDomains] check ${row.domain}:`, (e as Error).message);
  }
  const { data, error } = await db().from('custom_domains').update(update).eq('id', row.id).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

/** Changes the From address ("hello" in hello@updates.mayacohen.com). */
export async function setFromLocal(row: Row, rawFromLocal: unknown): Promise<Row> {
  const from_local = normalizeFromLocal(rawFromLocal);
  const { data, error } = await db().from('custom_domains')
    .update({ from_local, updated_date: new Date().toISOString() }).eq('id', row.id).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

/** Saves the look of emails sent from this domain (brandStyle.js); `null` resets it to Waldo's. */
export async function setStyle(row: Row, style: unknown): Promise<Row> {
  const brand_style = style ? normalizeStyle(style) : {};
  const { data, error } = await db().from('custom_domains')
    .update({ brand_style, updated_date: new Date().toISOString() }).eq('id', row.id).select('*').single();
  if (error) throw new Error(error.message);
  senderCache.delete(row.user_id);
  return data;
}

/** "Match my site": reads the member's own website and saves the style it suggests. */
export async function matchSiteStyle(row: Row, siteUrl?: unknown): Promise<Row> {
  let style: Row;
  try {
    style = await styleFromSite(row.domain, typeof siteUrl === 'string' && siteUrl ? siteUrl : row.brand_style?.site_url);
  } catch (e) {
    throw new DomainError((e as Error).message, 422);
  }
  return setStyle(row, style);
}

/** What the browser sees: the row plus the records to add, in one list. */
export function publicStatus(row: Row | null, user: Row): Row {
  const allowed = canUse(user, 'custom_domain');
  if (!row) return { domain: null, allowed, configured: vercelConfigured() };
  const records: DnsRecord[] = [...(row.web_records ?? []), ...(row.email_records ?? [])];
  const email = row.email_status === 'verified';
  const web = row.web_status === 'verified';
  return {
    allowed,
    configured: vercelConfigured(),
    domain: row.domain,
    from_local: row.from_local,
    from_address: `${row.from_local}@${row.domain}`,
    email_status: row.email_status,
    web_status: row.web_status,
    live: email && web,
    active: allowed && (email || web),
    records,
    brand_style: row.brand_style ?? {},
    last_checked_at: row.last_checked_at,
    last_error: row.last_error,
    created_date: row.created_date,
  };
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

export type Sender = {
  /** Display name for From: "Maya" on your own domain, "Maya via Waldo" otherwise. */
  fromName: string;
  /** hello@updates.mayacohen.com, or undefined for Waldo's address. */
  fromAddress?: string;
  /** Where links in the email point: https://updates.mayacohen.com or SITE_URL. */
  siteUrl: string;
  /** Set when the email goes out on the person's own domain: their header, look and footer. */
  brand?: { name: string; url: string; style?: Row };
};

const senderCache = new Map<string, { at: number; row: Row | null }>();

/**
 * How to send email on someone's behalf. Falls back to "<name> via Waldo" from
 * Waldo's address whenever their domain isn't verified or they're no longer on Pro.
 */
export async function senderFor(owner: Row): Promise<Sender> {
  const name = String(owner.display_name || owner.full_name || owner.email || 'Waldo');
  const fallback: Sender = { fromName: `${name} via Waldo`, siteUrl: SITE_URL };
  if (!owner?.id || !canUse(owner, 'custom_domain')) return fallback;

  let cached = senderCache.get(owner.id);
  if (!cached || Date.now() - cached.at > 60_000) {
    try {
      cached = { at: Date.now(), row: await getDomainRow(owner.id) };
    } catch (e) {
      console.error('[customDomains] senderFor:', (e as Error).message);
      cached = { at: Date.now(), row: null };
    }
    senderCache.set(owner.id, cached);
  }
  const row = cached.row;
  if (!row) return fallback;

  const siteUrl = row.web_status === 'verified' ? `https://${row.domain}` : SITE_URL;
  if (row.email_status !== 'verified') return { ...fallback, siteUrl };
  return {
    fromName: name,
    fromAddress: `${row.from_local}@${row.domain}`,
    siteUrl,
    brand: {
      name,
      url: siteUrl === SITE_URL ? (owner.username ? `${SITE_URL}/u/${encodeURIComponent(owner.username)}` : SITE_URL) : `${siteUrl}/`,
      style: row.brand_style ?? {},
    },
  };
}

/** sendEmail options for a Sender (spread into the options object). */
export function senderOptions(sender: Sender): Row {
  return {
    ...(sender.fromAddress ? { fromAddress: sender.fromAddress } : {}),
    ...(sender.brand ? { brand: sender.brand } : {}),
    linkBase: sender.siteUrl,
  };
}
