// Helps someone add their custom-domain DNS records themselves
// (src/components/billing/CustomDomainCard.jsx): finds who runs the domain's
// DNS from its nameservers, links to that provider's DNS page, and writes
// copyable step-by-step instructions (for the person, a helper, or an AI
// browser assistant).

// [nameserver pattern, provider name, DNS settings URL (apex -> url), provider tips]
const PROVIDERS = [
  [/registrar-servers\.com$/, 'Namecheap', (d) => `https://ap.www.namecheap.com/domains/domaincontrolpanel/${d}/advancedns`,
    'In Namecheap, use Domain List → Manage → Advanced DNS. MX records go under "Mail Settings": if it says Custom MX, add the MX there; if it shows Gmail or Email Forwarding, don\'t switch it (that would break your email) and ask for help instead.'],
  [/domaincontrol\.com$/, 'GoDaddy', (d) => `https://dcc.godaddy.com/control/dnsmanagement?domainName=${d}`, ''],
  [/ns\.cloudflare\.com$/, 'Cloudflare', () => 'https://dash.cloudflare.com/',
    'In Cloudflare, set the CNAME record to "DNS only" (grey cloud), not "Proxied".'],
  [/vercel-dns\.com$/, 'Vercel', () => 'https://vercel.com/dashboard/domains', ''],
  [/awsdns/, 'Amazon Route 53', () => 'https://console.aws.amazon.com/route53/v2/hostedzones', 'In Route 53, enter the full name for each record.'],
  [/(googledomains\.com|squarespacedns\.com)$/, 'Squarespace', (d) => `https://account.squarespace.com/domains/managed/${d}/dns/dns-settings`, ''],
  [/porkbun\.com$/, 'Porkbun', (d) => `https://porkbun.com/account/domainsSpeedy?domain=${d}`, ''],
  [/name\.com$/, 'Name.com', (d) => `https://www.name.com/account/domain/details/${d}#dns`, ''],
  [/hover\.com$/, 'Hover', (d) => `https://www.hover.com/control_panel/domain/${d}/dns`, ''],
  [/(wixdns\.net)$/, 'Wix', () => 'https://manage.wix.com/account/domains', ''],
  [/(dnsimple\.com|dnsimple-edge)/, 'DNSimple', () => 'https://dnsimple.com/dashboard', ''],
  [/digitalocean\.com$/, 'DigitalOcean', (d) => `https://cloud.digitalocean.com/networking/domains/${d}`, ''],
  [/(ionos|ui-dns)\./, 'IONOS', () => 'https://my.ionos.com/domains', ''],
];

/** The registrable domain the records belong to ("yourname.com"), from the record list. */
export function apexFromRecords(records = [], domain = '') {
  const r = records.find((x) => x.host && x.fqdn);
  if (!r) return domain.split('.').slice(-2).join('.');
  return r.host === '@' ? r.fqdn : r.fqdn.slice(r.host.length + 1);
}

/**
 * Who runs DNS for `apex`: { name, url, tips, nameservers } or { name: null, nameservers }.
 * Uses DNS-over-HTTPS from the browser; resolves to null when it can't tell.
 */
export async function detectDnsProvider(apex) {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(apex)}&type=NS`, {
      headers: { accept: 'application/dns-json' },
    });
    const json = await res.json();
    const nameservers = (json.Answer || []).filter((a) => a.type === 2).map((a) => String(a.data).toLowerCase().replace(/\.$/, ''));
    if (!nameservers.length) return null;
    for (const [pattern, name, url, tips] of PROVIDERS) {
      if (nameservers.some((ns) => pattern.test(ns))) return { name, url: url(apex), tips, nameservers };
    }
    return { name: null, url: null, tips: '', nameservers };
  } catch {
    return null;
  }
}

/** Plain-text setup instructions with every record, ready to paste anywhere. */
export function setupInstructions({ domain, apex, records = [], provider, profileUrl }) {
  const todo = records.filter((r) => r.status !== 'verified');
  const lines = [
    `Please add these DNS records for ${apex}${provider?.name ? ` in ${provider.name}` : ' at the company that manages its DNS (usually where the domain was bought)'}.`,
    `They connect ${domain} to Waldo, so email updates can be sent from it and its links open there.`,
    provider?.url ? `DNS settings: ${provider.url}` : '',
    '',
    'Rules:',
    '- Only ADD records. Do not change or delete any existing record: the website and email on ' + apex + ' must keep working.',
    `- Use the Host/Name exactly as written; the provider adds ".${apex}" itself. If it asks for the full name, use the "Full name" instead.`,
    '- TTL: automatic (or the lowest offered).',
    provider?.tips ? `- ${provider.tips}` : '- On Cloudflare, set CNAME records to "DNS only" (grey cloud).',
    '- If a record with the same Host and Type already exists with a different value, stop and ask before changing it.',
    '',
    'Records:',
    ...todo.map((r, i) => [
      `${i + 1}. Type: ${r.type}${r.optional ? ' (optional, recommended)' : ''}`,
      `   Host/Name: ${r.host}`,
      `   Full name: ${r.fqdn}`,
      `   Value: ${r.value}`,
      r.priority != null ? `   Priority: ${r.priority}` : '',
    ].filter(Boolean).join('\n')),
    '',
    `When they're saved, go back to ${profileUrl} and press "Check now" under "Your own domain". It can take a few minutes to an hour to show up.`,
  ];
  return lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
